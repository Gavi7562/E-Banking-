from decimal import Decimal

from django.contrib.auth import authenticate, password_validation
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Account, AuditLog, Complaint, KYCDetail, Loan, Transaction, User
from .services import create_default_customer_records


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "phone", "address", "role", "is_active"]
        read_only_fields = ["id", "role"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password", "first_name", "last_name", "phone", "address"]
        read_only_fields = ["id"]

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data, role=User.Role.CUSTOMER)
        user.set_password(password)
        user.save()
        create_default_customer_records(user)
        return user


class LoginSerializer(TokenObtainPairSerializer):
    username_field = User.USERNAME_FIELD

    def validate(self, attrs):
        username = attrs.get("username")
        password = attrs.get("password")
        user = authenticate(username=username, password=password)
        if not user:
            raise serializers.ValidationError("Invalid username or password.")
        if not user.is_active:
            raise serializers.ValidationError("User account is disabled.")
        data = super().validate(attrs)
        data["user"] = UserSerializer(user).data
        return data

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        return token


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Old password is incorrect.")
        return value

    def validate_new_password(self, value):
        password_validation.validate_password(value, self.context["request"].user)
        return value


class AccountSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Account
        fields = [
            "id",
            "user",
            "account_number",
            "ifsc",
            "balance",
            "status",
            "daily_transaction_limit",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "account_number", "ifsc", "balance", "created_at", "updated_at"]


class KYCSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = KYCDetail
        fields = [
            "id",
            "user",
            "id_type",
            "id_number",
            "document",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "status", "rejection_reason", "reviewed_by", "reviewed_at", "created_at", "updated_at"]


class KYCReviewSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["APPROVE", "REJECT"])
    rejection_reason = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["action"] == "REJECT" and not attrs.get("rejection_reason"):
            raise serializers.ValidationError({"rejection_reason": "Reason is required for rejection."})
        return attrs


class TransactionSerializer(serializers.ModelSerializer):
    from_account_number = serializers.CharField(source="from_account.account_number", read_only=True)
    to_account_number = serializers.CharField(source="to_account.account_number", read_only=True)
    from_customer = serializers.CharField(source="from_account.user.username", read_only=True)
    to_customer = serializers.CharField(source="to_account.user.username", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id",
            "reference",
            "from_account_number",
            "to_account_number",
            "from_customer",
            "to_customer",
            "transaction_type",
            "amount",
            "status",
            "description",
            "is_suspicious",
            "flagged_reason",
            "created_at",
        ]
        read_only_fields = fields


class MoneyActionSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1.00"))
    description = serializers.CharField(max_length=255, required=False, allow_blank=True)


class AccountMoneyActionSerializer(MoneyActionSerializer):
    account_number = serializers.CharField(max_length=18)


class AccountCredentialMoneyActionSerializer(AccountMoneyActionSerializer):
    ifsc = serializers.CharField(max_length=11)


class TransferSerializer(MoneyActionSerializer):
    account_number = serializers.CharField(max_length=18)
    ifsc = serializers.CharField(max_length=11)


class TransactionFlagSerializer(serializers.Serializer):
    flagged_reason = serializers.CharField()


class LoanSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Loan
        fields = [
            "id",
            "user",
            "amount",
            "tenure_months",
            "purpose",
            "annual_income",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "status", "rejection_reason", "reviewed_by", "reviewed_at", "created_at", "updated_at"]


class LoanReviewSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["APPROVE", "REJECT"])
    rejection_reason = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["action"] == "REJECT" and not attrs.get("rejection_reason"):
            raise serializers.ValidationError({"rejection_reason": "Reason is required for rejection."})
        return attrs


class ComplaintSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Complaint
        fields = [
            "id",
            "user",
            "subject",
            "description",
            "status",
            "resolution_notes",
            "handled_by",
            "resolved_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "handled_by", "resolved_at", "created_at", "updated_at"]


class ComplaintStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Complaint.Status.choices)
    resolution_notes = serializers.CharField(required=False, allow_blank=True)


class AuditLogSerializer(serializers.ModelSerializer):
    actor = UserSerializer(read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "action", "entity", "entity_id", "metadata", "ip_address", "created_at"]
