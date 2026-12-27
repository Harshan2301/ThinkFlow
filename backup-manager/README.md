# ThinkFlow Backup Manager

A separate, production-oriented backup application for ThinkFlow. It backs up the Railway
PostgreSQL database and the backend audio volume to encrypted objects in Cloudflare R2, and
provides a read-only Next.js dashboard for backup status.

This directory is independent from the existing ThinkFlow frontend (`../thinkflow-frontend`)
and backend (`../thinkflow-backend`). Do not deploy the worker against production until the
backend internal export endpoint and all secrets below are configured deliberately.

## Architecture

```text
Railway Postgres ──pg_dump/custom──▶ temp file ──SHA-256──▶ AES-256-GCM ──▶ Cloudflare R2
Railway backend  ──internal export─▶ temp ZIP  ──SHA-256──▶ AES-256-GCM ──▶ Cloudflare R2
Worker ──manifest JSON (hashes/sizes/object keys/status)──▶ R2 manifests/YYYY/MM/DD/

Next.js dashboard (server-side auth) ──reads manifests from R2──▶ status/history UI
```

- Database backups use `pg_dump -Fc --no-owner --no-acl` and are verified with `pg_restore --list`.
- Audio backups call the Spring Boot internal endpoint
  `GET /internal/backup/audio-archive` with header `X-Backup-Secret`. The endpoint streams a ZIP
  containing `manifest.json` plus `audio/<relative-path>` entries exported only from
  `THINKFLOW_UPLOAD_DIR`. It skips symbolic links and paths outside the upload root.
- Every database/audio artifact is encrypted with AES-256-GCM using a fresh random nonce.
  Encrypted format: `TFB1 || nonce(12) || tag(16) || ciphertext`.
- SHA-256 is calculated for plaintext and encrypted artifacts. Uploads are verified by object
  size and the `sha256` object metadata written at upload time.
- A run is marked `success` only when both artifacts upload and the manifest uploads successfully.

## Local installation

Prerequisites: Node.js 20+, npm, and PostgreSQL client tools (`pg_dump`/`pg_restore`) matching
or newer than the server major version for real runs. Tests use mocks/fixtures and do not connect
to production.

```bash
cd backup-manager
npm install
cp .env.example .env.local   # local shell tooling only; never commit .env.local
npm test
npm run build
npm run dev                  # dashboard at http://localhost:3000
```

Local worker execution (only against a test database/backend):

```bash
npm run worker
```

## Required environment variables

See `.env.example` for placeholders. Required groups:

| Area | Variables |
|---|---|
| Database | `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` |
| Backend export | `BACKEND_PRIVATE_URL`, `BACKUP_API_SECRET` |
| Cloudflare R2 | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` |
| Encryption | `BACKUP_ENCRYPTION_KEY` (32 bytes as hex or base64) |
| Dashboard | `BACKUP_DASHBOARD_PASSWORD`, `DASHBOARD_SESSION_SECRET` |

Never use `NEXT_PUBLIC_` for secrets. Dashboard/R2/backend secrets are read only in server code.

### Encryption key generation and recovery

Generate offline and store in a password manager/secret store (plus an offline recovery copy):

```bash
openssl rand -base64 32
# or: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Losing `BACKUP_ENCRYPTION_KEY` makes encrypted backups unrecoverable. Rotating the key only
affects future backups unless old objects are re-encrypted deliberately.

Generate the internal backend export secret the same way (at least 32 random bytes; the backend
rejects shorter configured secrets):

```bash
openssl rand -hex 32
```

Set the same value as `BACKUP_API_SECRET` on both the Railway backend service and the backup
worker. Never expose it to the frontend/dashboard browser code.

## Cloudflare R2 setup

1. Create the bucket (for example `thinkflow-backups`).
2. Create an R2 API token scoped to that bucket with object read/write permissions.
3. Store the account ID, access key ID, and secret access key only in the worker/dashboard
   server secret stores.
4. Objects are organized as:

```text
thinkflow-backups/
  database/YYYY/MM/DD/thinkflow-db-<runId>.dump.enc
  audio/YYYY/MM/DD/thinkflow-audio-<runId>.zip.enc
  manifests/YYYY/MM/DD/<runId>.json
```

Manifest JSON contains timestamps, sizes, SHA-256 hashes, object keys, encryption nonce/tag, and
status/errors. It must not contain credentials or record contents.

## Railway deployment

### Backend prerequisite

The ThinkFlow Spring Boot backend must already include the internal audio export endpoint and
have `BACKUP_API_SECRET` configured (Railway backend service secret). Do not deploy backend
changes automatically from this project; review and deploy the backend separately. The worker
reaches it over Railway private networking, typically:

```text
BACKEND_PRIVATE_URL=http://backend.railway.internal:8080
```

### Worker (Railway Cron)

1. Create a separate Railway service for this worker from this repository/directory using
   `worker/Dockerfile` (Node 22 + PostgreSQL 18 client tools).
2. Configure the PostgreSQL variables as Railway reference variables from the `Postgres` service
   (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`) in the worker service.
3. Set `BACKEND_PRIVATE_URL`, `BACKUP_API_SECRET`, all `R2_*` variables, and
   `BACKUP_ENCRYPTION_KEY` as worker secrets.
4. Configure a Railway Cron schedule:

```text
30 18 * * *
```

Railway Cron schedules use UTC; `18:30 UTC` is `00:00` in India (UTC+5:30) the next day.

The worker acquires a lock file, exits `0` only after both artifacts and the manifest verify,
and exits nonzero on any failure. It does not overlap runs intentionally; a second process that
finds a fresh lock exits nonzero.

### Dashboard (Vercel)

Deploy this `backup-manager` directory as its own Vercel project (separate from the ThinkFlow
frontend). Configure only server-side environment variables in Vercel:

- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
- `BACKUP_DASHBOARD_PASSWORD`, `DASHBOARD_SESSION_SECRET`

The dashboard is read-only. Manual backup execution is intentionally not exposed in the UI;
use the Railway Cron worker.

Before public dashboard launch, protect `/login` with durable edge/WAF rate limiting or Vercel
Deployment Protection/access control. Do not rely on process-local login throttling: Vercel
serverless instances are ephemeral and do not share counters reliably.

## Fast-track deployment (Vercel Cron + GitHub Actions)

Preferred $0-fixed-cost scheduling path:

1. Vercel Cron calls `/api/cron/backup` daily at `30 18 * * *` UTC (00:00 IST) with
   `Authorization: Bearer $CRON_SECRET`.
2. The route verifies `CRON_SECRET` and calls GitHub `workflow_dispatch` for
   `thinkflow-backup.yml` on `main` using server-only `GITHUB_DISPATCH_TOKEN`.
3. GitHub Actions builds `worker/Dockerfile` and runs the container with production secrets.
   The worker connects to Railway PostgreSQL through its public TCP proxy (`PGSSLMODE=require`)
   and to the backend audio export over HTTPS (`BACKEND_PRIVATE_URL`).
4. Artifacts are encrypted and uploaded to Cloudflare R2; the dashboard reads manifests server-side.

This path does not run `pg_dump` or large audio processing inside Vercel Functions. Railway Cron
remains an alternative if the worker is hosted as a Railway service instead.

## Restoration

Never restore automatically into the live production database. Restore only into a separate
empty test database first, verify counts/Flyway, and keep production untouched until a human
approves a recovery.

Example flow:

```bash
# 1) Download the encrypted object and manifest for the chosen run from R2.
# 2) Decrypt offline with the recovered key:
BACKUP_ENCRYPTION_KEY=... npm run worker -- worker/decryptBackup.ts <object.enc> <restored.dump>
#    (or: npx tsx worker/decryptBackup.ts <object.enc> <restored.dump>)

# 3) Verify integrity and archive readability:
sha256sum <restored.dump>        # compare with manifest plaintextSha256
pg_restore --list <restored.dump>

# 4) Create a separate empty test database and restore only there:
createdb thinkflow_restore_test
pg_restore --no-owner --no-acl --exit-on-error -d thinkflow_restore_test <restored.dump>

# 5) Verify row counts and Flyway history in the test database before any production decision.
```

Audio restore verification: decrypt the audio ZIP, check `manifest.json` hashes/sizes for each
`audio/...` entry, and extract only to a scratch directory for inspection. Do not overwrite the
live Railway volume until a separate forward-fix/maintenance plan is approved.

Do not enable automatic deletion/rotation of old R2 backups until a successful restoration test
has been completed and recorded.

## Testing

```bash
npm test
npm run build
```

Tests cover AES-GCM round-trip and wrong-key handling, SHA-256, pg_dump argument/verification
command construction with mocked executables, mocked audio fetch, manifest generation/summaries,
partial-failure handling with a mocked uploader, and dashboard password/session helpers.

## Troubleshooting

- **`pg_dump` server/version mismatch:** use PostgreSQL client tools at least as new as the
  Railway server major version (the worker Dockerfile installs the PG18 client).
- **R2 signature/endpoint errors:** confirm the account ID endpoint
  `https://<account>.r2.cloudflarestorage.com`, bucket name, and token scope.
- **Backend export 404:** the internal endpoint intentionally returns 404 when
  `BACKUP_API_SECRET` is missing/wrong on the backend or the worker secret does not match.
- **Dashboard shows not configured:** server R2/dashboard env vars are missing in the dashboard
  deployment. Do not move them to `NEXT_PUBLIC_` variables.
