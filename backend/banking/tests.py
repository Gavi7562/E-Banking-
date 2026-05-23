from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Account, KYCDetail, Loan, Transaction
from .services import create_default_customer_records


User = get_user_model()
ADMIN_PASSWORD = "Admin@2026#Bank"


class BankingApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username="admin",
            email="admin@example.com",
            password=ADMIN_PASSWORD,
            role=User.Role.ADMIN,
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            username="maya",
            email="maya@example.com",
            password="CustomerPass123!",
            role=User.Role.CUSTOMER,
        )
        create_default_customer_records(self.customer)
        self.customer.account.status = Account.Status.ACTIVE
        self.customer.account.balance = Decimal("5000.00")
        self.customer.account.save()

    def login(self, username, password):
        response = self.client.post("/api/auth/login/", {"username": username, "password": password}, format="json")
        self.assertEqual(response.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def test_customer_can_deposit(self):
        self.login("maya", "CustomerPass123!")
        response = self.client.post("/api/transactions/deposit/", {"amount": "1000.00"}, format="json")
        self.assertEqual(response.status_code, 201)
        self.customer.account.refresh_from_db()
        self.assertEqual(self.customer.account.balance, Decimal("6000.00"))

    def test_customer_cannot_access_all_customers(self):
        self.login("maya", "CustomerPass123!")
        response = self.client.get("/api/customers/")
        self.assertEqual(response.status_code, 403)

    def test_customer_can_submit_kyc_details(self):
        self.login("maya", "CustomerPass123!")
        response = self.client.put(
            f"/api/kyc/{self.customer.kyc.id}/",
            {"id_type": "Aadhaar", "id_number": "1234-5678-9012"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.customer.kyc.refresh_from_db()
        self.assertEqual(self.customer.kyc.id_type, "Aadhaar")
        self.assertEqual(self.customer.kyc.id_number, "1234-5678-9012")
        self.assertEqual(self.customer.kyc.status, KYCDetail.Status.PENDING)

    def test_admin_can_approve_kyc(self):
        self.customer.kyc.status = KYCDetail.Status.PENDING
        self.customer.kyc.save()
        self.login("admin", ADMIN_PASSWORD)
        response = self.client.post(f"/api/kyc/{self.customer.kyc.id}/review/", {"action": "APPROVE"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.customer.kyc.refresh_from_db()
        self.assertEqual(self.customer.kyc.status, KYCDetail.Status.APPROVED)

    def test_admin_can_deposit_to_customer_by_account_number(self):
        self.login("admin", ADMIN_PASSWORD)
        response = self.client.post(
            "/api/accounts/admin-deposit/",
            {"account_number": self.customer.account.account_number, "amount": "750.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.customer.account.refresh_from_db()
        self.assertEqual(self.customer.account.balance, Decimal("5750.00"))

    def test_admin_can_transfer_to_customer_by_account_credentials(self):
        self.login("admin", ADMIN_PASSWORD)
        response = self.client.post(
            "/api/accounts/admin-transfer/",
            {
                "account_number": self.customer.account.account_number,
                "ifsc": self.customer.account.ifsc,
                "amount": "1250.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.customer.account.refresh_from_db()
        self.assertEqual(self.customer.account.balance, Decimal("6250.00"))

    def test_admin_can_withdraw_from_customer_by_account_number(self):
        self.login("admin", ADMIN_PASSWORD)
        response = self.client.post(
            "/api/accounts/admin-withdraw/",
            {"account_number": self.customer.account.account_number, "ifsc": self.customer.account.ifsc, "amount": "500.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.customer.account.refresh_from_db()
        self.assertEqual(self.customer.account.balance, Decimal("4500.00"))

    def test_high_value_transfer_is_flagged(self):
        recipient = User.objects.create_user(username="lee", email="lee@example.com", password="CustomerPass123!")
        create_default_customer_records(recipient)
        recipient.account.status = Account.Status.ACTIVE
        recipient.account.save()
        self.customer.account.balance = Decimal("200000.00")
        self.customer.account.daily_transaction_limit = Decimal("250000.00")
        self.customer.account.save()
        self.login("maya", "CustomerPass123!")
        response = self.client.post(
            "/api/transactions/transfer/",
            {"amount": "150000.00", "account_number": recipient.account.account_number, "ifsc": recipient.account.ifsc},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Transaction.objects.latest("created_at").status, Transaction.Status.FLAGGED)

    def test_customer_can_apply_for_loan(self):
        self.login("maya", "CustomerPass123!")
        response = self.client.post(
            "/api/loans/",
            {"amount": "100000.00", "tenure_months": 24, "purpose": "Education", "annual_income": "800000.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Loan.objects.count(), 1)
        
