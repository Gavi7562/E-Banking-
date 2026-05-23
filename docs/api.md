# Banking API

Base URL: `http://localhost:8000/api`

All protected endpoints require:

```http
Authorization: Bearer <access_token>
```

Paginated list responses use DRF's default shape: `count`, `next`, `previous`, `results`.

## Auth

| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| POST | `/auth/register/` | Public | Register customer |
| POST | `/auth/login/` | Public | Get access and refresh token |
| POST | `/auth/refresh/` | Public | Refresh access token |
| POST | `/auth/logout/` | Authenticated | Blacklist refresh token |
| GET | `/auth/me/` | Authenticated | Current profile |
| PUT | `/auth/me/` | Authenticated | Update profile |
| POST | `/auth/change-password/` | Authenticated | Change password |

Login body:

```json
{ "username": "maya", "password": "CustomerPass123!" }
```

## Admin

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/analytics/` | Dashboard metrics |
| GET | `/customers/` | List customers |
| GET | `/accounts/` | List all accounts |
| POST | `/accounts/{id}/activate/` | Activate account |
| POST | `/accounts/{id}/deactivate/` | Deactivate account |
| POST | `/accounts/{id}/limit/` | Set daily transaction limit |
| GET | `/kyc/` | List KYC records |
| POST | `/kyc/{id}/review/` | Approve/reject KYC |
| GET | `/transactions/` | List all transactions |
| POST | `/transactions/{id}/flag/` | Flag suspicious transaction |
| GET | `/loans/` | List loan applications |
| POST | `/loans/{id}/review/` | Approve/reject loan |
| GET | `/complaints/` | List complaints |
| POST | `/complaints/{id}/status/` | Update complaint status |
| GET | `/audit-logs/` | View audit logs |

Review body:

```json
{ "action": "APPROVE" }
```

Rejection body:

```json
{ "action": "REJECT", "rejection_reason": "Document mismatch" }
```

## Customer

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/accounts/` | Own account |
| POST | `/accounts/close_request/` | Request account closure |
| GET/PUT | `/kyc/{id}/` | View/update own KYC |
| POST | `/transactions/deposit/` | Deposit money |
| POST | `/transactions/withdraw/` | Withdraw money |
| POST | `/transactions/transfer/` | Transfer money |
| GET | `/transactions/` | Own transaction history |
| POST | `/loans/` | Apply for loan |
| GET | `/loans/` | Track own loans |
| POST | `/complaints/` | Raise complaint |
| GET | `/complaints/` | Track complaints |

Transfer body:

```json
{
  "amount": "2500.00",
  "account_number": "10000000000002",
  "ifsc": "SBIN0001001",
  "description": "Rent"
}
```
