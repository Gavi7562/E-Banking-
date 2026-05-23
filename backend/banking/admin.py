from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import AuditLog, Complaint, KYCDetail, Loan, Transaction, User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Banking", {"fields": ("role", "phone", "address")}),)
    list_display = ("username", "email", "role", "is_active", "is_staff")
    list_filter = ("role", "is_active", "is_staff")
    search_fields = ("username", "email", "phone")


admin.site.register(KYCDetail)
admin.site.register(Transaction)
admin.site.register(Loan)
admin.site.register(Complaint)
admin.site.register(AuditLog)
