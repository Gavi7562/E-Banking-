from django.db.models import Count, Q, Sum
from django.utils.decorators import method_decorator
from django.utils import timezone
from django_ratelimit.decorators import ratelimit
from rest_framework import decorators, filters, mixins, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import CreateAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Account, AuditLog, Complaint, KYCDetail, Loan, Transaction, User, mark_review
from .permissions import IsAdminRole
from .serializers import (
    AccountMoneyActionSerializer,
    AccountCredentialMoneyActionSerializer,
    AccountSerializer,
    AuditLogSerializer,
    ChangePasswordSerializer,
    ComplaintSerializer,
    ComplaintStatusSerializer,
    KYCReviewSerializer,
    KYCSerializer,
    LoanReviewSerializer,
    LoanSerializer,
    LoginSerializer,
    MoneyActionSerializer,
    RegisterSerializer,
    TransactionFlagSerializer,
    TransactionSerializer,
    TransferSerializer,
    UserSerializer,
)
from .services import audit, deposit, notify_user, transfer, withdraw


class RegisterView(CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

    @method_decorator(ratelimit(key="ip", rate="10/m", block=True))
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            return Response({"detail": "refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        RefreshToken(refresh).blacklist()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def put(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        audit(request.user, "PROFILE_UPDATED", "User", request.user.id, request=request)
        return Response(serializer.data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        audit(request.user, "PASSWORD_CHANGED", "User", request.user.id, request=request)
        return Response({"detail": "Password updated."})


class CustomerViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]
    queryset = User.objects.filter(role=User.Role.CUSTOMER).order_by("-date_joined")
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["username", "email", "first_name", "last_name", "phone"]
    ordering_fields = ["date_joined", "username", "email"]


class AccountViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AccountSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["account_number", "user__username", "user__email"]
    ordering_fields = ["created_at", "balance", "status"]

    def get_queryset(self):
        qs = Account.objects.select_related("user").order_by("-created_at")
        if self.request.user.is_admin_role:
            return qs
        return qs.filter(user=self.request.user)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def activate(self, request, pk=None):
        account = self.get_object()
        account.is_active = True
        account.status = Account.Status.ACTIVE
        account.save(update_fields=["is_active", "status", "updated_at"])
        audit(request.user, "ACCOUNT_ACTIVATED", "Account", account.id, request=request)
        return Response(AccountSerializer(account).data)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def deactivate(self, request, pk=None):
        account = self.get_object()
        account.is_active = False
        account.status = Account.Status.INACTIVE
        account.save(update_fields=["is_active", "status", "updated_at"])
        audit(request.user, "ACCOUNT_DEACTIVATED", "Account", account.id, request=request)
        return Response(AccountSerializer(account).data)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def limit(self, request, pk=None):
        account = self.get_object()
        amount = request.data.get("daily_transaction_limit")
        if amount is None:
            raise ValidationError({"daily_transaction_limit": "This field is required."})
        account.daily_transaction_limit = amount
        account.save(update_fields=["daily_transaction_limit", "updated_at"])
        audit(request.user, "TRANSACTION_LIMIT_SET", "Account", account.id, {"limit": str(amount)}, request)
        return Response(AccountSerializer(account).data)

    @decorators.action(detail=False, methods=["post"])
    def close_request(self, request):
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "Please provide a reason for closing the account."})
        if not hasattr(request.user, "account"):
            raise ValidationError({"detail": "Only customers with an account can request account closure."})
        account = request.user.account
        account.status = Account.Status.CLOSED_REQUESTED
        account.save(update_fields=["status", "updated_at"])
        Complaint.objects.create(
            user=request.user,
            subject="Account Closure Request",
            description=reason,
        )
        audit(request.user, "ACCOUNT_CLOSE_REQUESTED", "Account", account.id, {"reason": reason}, request)
        return Response(AccountSerializer(account).data)

    @decorators.action(detail=False, methods=["post"], permission_classes=[IsAdminRole], url_path="admin-deposit")
    def admin_deposit(self, request):
        serializer = AccountMoneyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            account = Account.objects.select_related("user").get(account_number=serializer.validated_data["account_number"])
            tx = deposit(
                account,
                serializer.validated_data["amount"],
                serializer.validated_data.get("description", "Admin cash deposit"),
            )
        except (Account.DoesNotExist, ValueError) as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "ADMIN_DEPOSIT_CREATED", "Transaction", tx.id, {"account": account.account_number}, request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

    @decorators.action(detail=False, methods=["post"], permission_classes=[IsAdminRole], url_path="admin-transfer")
    def admin_transfer(self, request):
        serializer = AccountCredentialMoneyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            account = Account.objects.select_related("user").get(
                account_number=serializer.validated_data["account_number"],
                ifsc=serializer.validated_data["ifsc"],
            )
            tx = deposit(
                account,
                serializer.validated_data["amount"],
                serializer.validated_data.get("description", "Admin fund transfer"),
            )
        except (Account.DoesNotExist, ValueError) as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "ADMIN_TRANSFER_CREATED", "Transaction", tx.id, {"account": account.account_number}, request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

    @decorators.action(detail=False, methods=["post"], permission_classes=[IsAdminRole], url_path="admin-withdraw")
    def admin_withdraw(self, request):
        serializer = AccountCredentialMoneyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            account = Account.objects.select_related("user").get(
                account_number=serializer.validated_data["account_number"],
                ifsc=serializer.validated_data["ifsc"],
            )
            tx = withdraw(
                account,
                serializer.validated_data["amount"],
                serializer.validated_data.get("description", "Admin cash withdrawal"),
            )
        except (Account.DoesNotExist, ValueError) as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "ADMIN_WITHDRAW_CREATED", "Transaction", tx.id, {"account": account.account_number}, request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)


class KYCViewSet(viewsets.ModelViewSet):
    serializer_class = KYCSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["user__username", "id_number", "status"]
    ordering_fields = ["created_at", "status"]

    def get_queryset(self):
        qs = KYCDetail.objects.select_related("user", "reviewed_by").order_by("-created_at")
        if self.request.user.is_admin_role:
            return qs
        return qs.filter(user=self.request.user)

    def perform_create(self, serializer):
        if self.request.user.is_admin_role:
            raise PermissionDenied("Admins should use the review endpoint.")
        if KYCDetail.objects.filter(user=self.request.user).exists():
            raise ValidationError({"detail": "KYC details already exist. Please update the existing request."})
        serializer.save(user=self.request.user, status=KYCDetail.Status.PENDING, rejection_reason="")
        audit(self.request.user, "KYC_SUBMITTED", "KYCDetail", serializer.instance.id, request=self.request)

    def perform_update(self, serializer):
        if self.request.user.is_admin_role:
            raise PermissionDenied("Admins should use the review endpoint.")
        serializer.save(status=KYCDetail.Status.PENDING, rejection_reason="")
        audit(self.request.user, "KYC_SUBMITTED", "KYCDetail", serializer.instance.id, request=self.request)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def review(self, request, pk=None):
        kyc = self.get_object()
        serializer = KYCReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data["action"] == "APPROVE":
            kyc.status = KYCDetail.Status.APPROVED
            kyc.rejection_reason = ""
            if hasattr(kyc.user, "account"):
                kyc.user.account.status = Account.Status.ACTIVE
                kyc.user.account.is_active = True
                kyc.user.account.save(update_fields=["status", "is_active", "updated_at"])
        else:
            kyc.status = KYCDetail.Status.REJECTED
            kyc.rejection_reason = serializer.validated_data["rejection_reason"]
        mark_review(kyc, request.user)
        kyc.save()
        audit(request.user, "KYC_REVIEWED", "KYCDetail", kyc.id, {"status": kyc.status}, request)
        notify_user(kyc.user, "KYC status updated", f"Your KYC status is now {kyc.status}.")
        return Response(KYCSerializer(kyc).data)


class TransactionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = TransactionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "reference",
        "description",
        "from_account__account_number",
        "to_account__account_number",
        "from_account__user__username",
        "from_account__user__first_name",
        "from_account__user__last_name",
        "to_account__user__username",
        "to_account__user__first_name",
        "to_account__user__last_name",
    ]
    ordering_fields = ["created_at", "amount", "status"]

    def get_queryset(self):
        qs = Transaction.objects.select_related("from_account__user", "to_account__user").order_by("-created_at")
        if self.request.user.is_admin_role:
            return qs
        account = self.request.user.account
        return qs.filter(Q(from_account=account) | Q(to_account=account))

    @decorators.action(detail=False, methods=["post"])
    def deposit(self, request):
        serializer = MoneyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            tx = deposit(request.user.account, serializer.validated_data["amount"], serializer.validated_data.get("description", ""))
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "DEPOSIT_CREATED", "Transaction", tx.id, request=request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

    @decorators.action(detail=False, methods=["post"])
    def withdraw(self, request):
        serializer = MoneyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            tx = withdraw(request.user.account, serializer.validated_data["amount"], serializer.validated_data.get("description", ""))
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "WITHDRAW_CREATED", "Transaction", tx.id, request=request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

    @decorators.action(detail=False, methods=["post"])
    def transfer(self, request):
        serializer = TransferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            tx = transfer(
                request.user.account,
                serializer.validated_data["account_number"],
                serializer.validated_data["ifsc"],
                serializer.validated_data["amount"],
                serializer.validated_data.get("description", ""),
            )
        except (ValueError, Account.DoesNotExist) as exc:
            raise ValidationError({"detail": str(exc)})
        audit(request.user, "TRANSFER_CREATED", "Transaction", tx.id, request=request)
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def flag(self, request, pk=None):
        tx = self.get_object()
        serializer = TransactionFlagSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tx.is_suspicious = True
        tx.status = Transaction.Status.FLAGGED
        tx.flagged_reason = serializer.validated_data["flagged_reason"]
        tx.save(update_fields=["is_suspicious", "status", "flagged_reason", "updated_at"])
        audit(request.user, "TRANSACTION_FLAGGED", "Transaction", tx.id, request=request)
        return Response(TransactionSerializer(tx).data)


class LoanViewSet(viewsets.ModelViewSet):
    serializer_class = LoanSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["purpose", "status", "user__username"]
    ordering_fields = ["created_at", "amount", "status"]

    def get_queryset(self):
        qs = Loan.objects.select_related("user", "reviewed_by").order_by("-created_at")
        if self.request.user.is_admin_role:
            return qs
        return qs.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
        audit(self.request.user, "LOAN_APPLIED", "Loan", serializer.instance.id, request=self.request)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def review(self, request, pk=None):
        loan = self.get_object()
        serializer = LoanReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        loan.status = Loan.Status.APPROVED if serializer.validated_data["action"] == "APPROVE" else Loan.Status.REJECTED
        loan.rejection_reason = serializer.validated_data.get("rejection_reason", "")
        mark_review(loan, request.user)
        loan.save()
        audit(request.user, "LOAN_REVIEWED", "Loan", loan.id, {"status": loan.status}, request)
        notify_user(loan.user, "Loan status updated", f"Your loan status is now {loan.status}.")
        return Response(LoanSerializer(loan).data)


class ComplaintViewSet(viewsets.ModelViewSet):
    serializer_class = ComplaintSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["subject", "description", "status", "user__username"]
    ordering_fields = ["created_at", "status"]

    def get_queryset(self):
        qs = Complaint.objects.select_related("user", "handled_by").order_by("-created_at")
        if self.request.user.is_admin_role:
            return qs
        return qs.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
        audit(self.request.user, "COMPLAINT_CREATED", "Complaint", serializer.instance.id, request=self.request)

    @decorators.action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def status(self, request, pk=None):
        complaint = self.get_object()
        serializer = ComplaintStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        complaint.status = serializer.validated_data["status"]
        complaint.resolution_notes = serializer.validated_data.get("resolution_notes", complaint.resolution_notes)
        complaint.handled_by = request.user
        if complaint.status in [Complaint.Status.RESOLVED, Complaint.Status.CLOSED]:
            complaint.resolved_at = timezone.now()
        complaint.save()
        audit(request.user, "COMPLAINT_UPDATED", "Complaint", complaint.id, {"status": complaint.status}, request)
        return Response(ComplaintSerializer(complaint).data)


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminRole]
    queryset = AuditLog.objects.select_related("actor").order_by("-created_at")
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["action", "entity", "entity_id", "actor__username"]
    ordering_fields = ["created_at", "action"]


class AnalyticsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(
            {
                "customers": User.objects.filter(role=User.Role.CUSTOMER).count(),
                "active_accounts": Account.objects.filter(status=Account.Status.ACTIVE, is_active=True).count(),
                "pending_kyc": KYCDetail.objects.filter(status=KYCDetail.Status.PENDING).count(),
                "pending_loans": Loan.objects.filter(status=Loan.Status.PENDING).count(),
                "open_complaints": Complaint.objects.filter(status__in=[Complaint.Status.OPEN, Complaint.Status.IN_PROGRESS]).count(),
                "transaction_volume": Transaction.objects.aggregate(total=Sum("amount"))["total"] or 0,
                "transactions_by_type": Transaction.objects.values("transaction_type").annotate(count=Count("id")),
            }
        )
