# E-Bank

A production-oriented banking application demo with Django REST Framework, MySQL, JWT auth, role-based access, and a React dashboard UI.

## Structure

```text
Banking/
  backend/
    banking_project/      Django settings and root URLs
    banking/              Domain models, serializers, services, APIs, tests
    requirements.txt
    .env.example
  frontend/
    src/
      api/                fetch client with JWT refresh handling
      components/         shared layout, table, badges, protected routes
      context/            auth state
      pages/              login, dashboards, transactions, loans, complaints, profile
    package.json
  docs/
    api.md
    schema.sql
  postman/
    Banking.postman_collection.json
```

## Backend Setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Create a MySQL database:

```sql
CREATE DATABASE banking_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Run Django:

```bash
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

To create an admin API user, set `role=ADMIN` in Django admin for that superuser or update it in the database.

## Frontend Setup

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Default API base URL is `http://localhost:8000/api`. Override with:

```bash
VITE_API_BASE_URL=http://localhost:8000/api npm run dev
```

## Tests

Backend:

```bash
cd backend
python manage.py test
```

For local test runs without MySQL credentials:

```bash
set DJANGO_DB_ENGINE=sqlite
python manage.py test
```

Frontend:

```bash
cd frontend
npm test
```

## GitHub Setup

This project is ready to upload as one repository containing both `backend/` and `frontend/`.

```bash
git init
git add .
git commit -m "Initial banking app setup"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Do not commit local/generated files such as:

- `node_modules/`
- `frontend/dist/`
- `backend/venv/`
- `backend/db.sqlite3`
- `backend/.env`

Use `backend/.env.example` and `frontend/.env.example` as templates for local setup. Put real secrets only in local `.env` files or hosting-provider environment variables.

## Continuous Integration

GitHub Actions runs on pushes and pull requests to `main`:

- backend Django tests with SQLite
- frontend unit tests
- frontend production build

## Security Notes

- Passwords use Django's `BCryptSHA256PasswordHasher`.
- JWT access tokens are short lived; refresh tokens rotate and are blacklisted after use.
- Role-based permissions protect admin-only APIs.
- ORM queries and serializers provide SQL injection and input validation protection.
- React escapes rendered text by default; the UI does not inject user HTML.
- Login is rate-limited by IP through `django-ratelimit`.
- Audit logs capture sensitive admin/customer actions.
