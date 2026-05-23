import uuid
from decimal import Decimal

from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone

from .models import Account, AuditLog, KYCDetail, Transaction


BANK_IFSC = "SBIN0001001"


def create_default_customer_records(user):
    account_number = f"1000{user.id:010d}"
    Account.objects.get_or_create(user=user, defaults={"account_number": account_number, "ifsc": BANK_IFSC})
    KYCDetail.objects.get_or_create(user=user)


def audit(actor, action, entity, entity_id, metadata=None, request=None):
    ip_address = None
    if request:
        ip_address = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR", "")).split(",")[0]
    AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        entity=entity,
        entity_id=str(entity_id),
        metadata=metadata or {},
        ip_address=ip_address or None,
    )


def notify_user(user, subject, message):
    if user.email:
        send_mail(subject, message, None, [user.email], fail_silently=True)


def _assert_account_can_transact(account):
    if not account.is_active or account.status != Account.Status.ACTIVE:
        raise ValueError("Account is not active or KYC-approved.")


def _daily_total(account):
    start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    total = (
        Transaction.objects.filter(
            Q(from_account=account),
            created_at__gte=start,
            status__in=[Transaction.Status.SUCCESS, Transaction.Status.FLAGGED],
        ).aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )
    return total


@transaction.atomic
def deposit(account, amount, description="Cash deposit"):
    account = Account.objects.select_for_update().get(pk=account.pk)
    _assert_account_can_transact(account)
    account.balance += amount
    account.save(update_fields=["balance", "updated_at"])
    return Transaction.objects.create(
        reference=str(uuid.uuid4()),
        to_account=account,
        transaction_type=Transaction.Type.DEPOSIT,
        amount=amount,
        description=description,
    )


@transaction.atomic
def withdraw(account, amount, description="Cash withdrawal"):
    account = Account.objects.select_for_update().get(pk=account.pk)
    _assert_account_can_transact(account)
    if account.balance < amount:
        raise ValueError("Insufficient balance.")
    if _daily_total(account) + amount > account.daily_transaction_limit:
        raise ValueError("Daily transaction limit exceeded.")
    account.balance -= amount
    account.save(update_fields=["balance", "updated_at"])
    return Transaction.objects.create(
        reference=str(uuid.uuid4()),
        from_account=account,
        transaction_type=Transaction.Type.WITHDRAW,
        amount=amount,
        description=description,
    )
    
@transaction.atomic
def transfer(from_account, to_account_number, ifsc, amount, description="Fund transfer"):
    source = Account.objects.select_for_update().get(pk=from_account.pk)
    target = Account.objects.select_for_update().get(account_number=to_account_number, ifsc=ifsc)
    _assert_account_can_transact(source)
    _assert_account_can_transact(target)
    if source.pk == target.pk:
        raise ValueError("Cannot transfer to the same account.")
    if source.balance < amount:
        raise ValueError("Insufficient balance.")
    if _daily_total(source) + amount > source.daily_transaction_limit:
        raise ValueError("Daily transaction limit exceeded.")
    source.balance -= amount
    target.balance += amount
    source.save(update_fields=["balance", "updated_at"])
    target.save(update_fields=["balance", "updated_at"])
    suspicious = amount >= Decimal("100000.00")
    return Transaction.objects.create(
        reference=str(uuid.uuid4()),
        from_account=source,
        to_account=target,
        transaction_type=Transaction.Type.TRANSFER,
        amount=amount,
        status=Transaction.Status.FLAGGED if suspicious else Transaction.Status.SUCCESS,
        is_suspicious=suspicious,
        flagged_reason="High-value transfer auto-flagged." if suspicious else "",
        description=description,
    )