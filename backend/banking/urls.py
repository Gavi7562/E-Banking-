from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AccountViewSet,
    AnalyticsView,
    AuditLogViewSet,
    ChangePasswordView,
    ComplaintViewSet,
    CustomerViewSet,
    KYCViewSet,
    LoanViewSet,
    MeView,
    RegisterView,
    TransactionViewSet,
)

router = DefaultRouter()
router.register("customers", CustomerViewSet, basename="customers")
router.register("accounts", AccountViewSet, basename="accounts")
router.register("kyc", KYCViewSet, basename="kyc")
router.register("transactions", TransactionViewSet, basename="transactions")
router.register("loans", LoanViewSet, basename="loans")
router.register("complaints", ComplaintViewSet, basename="complaints")
router.register("audit-logs", AuditLogViewSet, basename="audit-logs")

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("admin/analytics/", AnalyticsView.as_view(), name="analytics"),
    path("", include(router.urls)),
]
