# Work Proof Manager

This project deploys best as one Node.js web app:

- the server serves the frontend pages
- the same server owns the API
- PostgreSQL stores production data

The complete deployable app lives in `frontend`. The older `backend` folder is not used for production deployment because it only implements part of the API.

## Local Run

```bash
cd frontend
npm install
npm test
npm start
```

Open `http://localhost:4173`.

## Docker Run

```bash
docker compose up --build
```

Open `http://localhost:4173`.

## Web Hosting Setup

Use these settings on a Node hosting provider:

- Root directory: repo root, or `frontend`
- Build command from repo root: `npm install`
- Start command from repo root: `npm start`
- Build command from `frontend`: `npm install`
- Start command from `frontend`: `npm start`

Set these environment variables:

```bash
NODE_ENV=production
HOST=0.0.0.0
INCLUDE_DEMO_DATA=false
TRUST_PROXY=true
DATABASE_URL=postgres://user:password@host:5432/database
DATABASE_SSL=true
ADMIN_EMAIL=admin@yourcompany.com
ADMIN_PASSWORD=change-this-admin-password
CEO_EMAIL=ceo@yourcompany.com
CEO_PASSWORD=change-this-ceo-password
WORKER_EMAIL=worker@yourcompany.com
WORKER_PASSWORD=change-this-worker-password
```

Most web hosts set `PORT` automatically. If your host asks for one, use `4173`.

If your database is on the same private network and does not require SSL, set `DATABASE_SSL=false`.
