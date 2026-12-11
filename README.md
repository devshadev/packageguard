# PackageGuard API

Multi-tenant SaaS backend for scanning npm project dependencies for known malicious or vulnerable packages.

## Tech Stack
- **Runtime**: Node.js 20
- **Framework**: Express.js
- **Database**: PostgreSQL 16
- **Authentication**: JWT with bcrypt password hashing
- **Containerization**: Docker + Docker Compose

## Project Structure
```
packageguard/
├── src/
│   ├── server.js          # Express app entry point
│   ├── db.js              # PostgreSQL connection pool
│   ├── auth.js            # Authentication routes & middleware
│   ├── projects.js        # Project management routes
│   └── scans.js           # Scan & usage routes
├── db/
│   ├── 01_schema.sql      # Table definitions
│   └── 02_seed.sql        # Test data
├── frontend/              # Optional React web interface
├── test/
│   ├── sample-lock.json   # Valid package-lock with risky packages
│   └── invalid-lock.json  # Invalid file for testing
├── frontend/              # Optional React web interface (Vite)
├── Dockerfile
├── docker-compose.yml
├── package.json
├── TEST_RESULTS.md
├── PackageGuard_Design_Brief.pdf
└── README.md
```

## How to Build and Start

1. Ensure Docker Desktop is running.
2. Open a terminal in the project root directory.
3. Run:
   ```
   docker compose up --build
   ```

The API will be available at http://localhost:3000.
No `.env` file is needed: all configuration is in `docker-compose.yml`.

## Optional: Web Frontend

The API alone covers the assignment, but a React frontend is included in `frontend/`. It is not containerised and needs Node.js installed. With the API running:
```
cd frontend
npm install
npm run dev
```
Then open http://localhost:5173 and log in with one of the test accounts below.

## Optional: Web Interface

The HTTP API above is the required part of the assignment. A React frontend is also included for convenience; it is not containerised and runs separately with Node.js 20+:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in with one of the test accounts below. The API must already be running on port 3000.

## Initialising Test Data

The database initialises automatically on the first start from `db/01_schema.sql` (tables) and `db/02_seed.sql` (plans, the two test tenants, their accounts and synthetic threat data).

To reset the database and reload the test data:
```
docker compose down -v
docker compose up --build
```

## Test Credentials

**Tenant A — TechNova Solutions (Starter Plan)**
- Email: alice@technova.test
- Password: password123
- Plan: Starter (10 scans/month)

**Tenant B — DevSecure Technologies (Pro Plan)**
- Email: bob@devsecure.test
- Password: password123
- Plan: Pro (100 scans/month)

## API Endpoints

**Authentication**
- `POST /auth/register` : Register new organization
- `POST /auth/login` : Login and receive JWT token

**Projects**
- `POST /projects` : Create project (requires auth)
- `GET /projects` : List projects for authenticated org
- `GET /projects/:id` : Get specific project (404 if not owned)

**Scans**
- `POST /projects/:id/scans` : Upload package-lock.json (as JSON body) and scan
- `GET /projects/:id/scans` : List scan history
- `GET /scans/:id` : Get scan report with findings

**Usage**
- `GET /usage` : Check monthly scan usage and limit

## Making Requests as Each Tenant

The server identifies the tenant from the verified JWT, so to act as a tenant, log in with its account and send the token in the `Authorization: Bearer <token>` header.

### Windows (PowerShell)
```powershell
$U = "http://localhost:3000"

# Log in as Tenant A and Tenant B
$A = (Invoke-RestMethod -Method Post -Uri "$U/auth/login" -ContentType "application/json" -Body '{"email":"alice@technova.test","password":"password123"}').token
$B = (Invoke-RestMethod -Method Post -Uri "$U/auth/login" -ContentType "application/json" -Body '{"email":"bob@devsecure.test","password":"password123"}').token

# Tenant A: create a project and scan it
Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers @{Authorization="Bearer $A"} -ContentType "application/json" -Body '{"name":"Customer Portal"}'
$lock = Get-Content -Raw test\sample-lock.json
Invoke-RestMethod -Method Post -Uri "$U/projects/<projectId>/scans" -Headers @{Authorization="Bearer $A"} -ContentType "application/json" -Body $lock

# Tenant B: same requests with $B
Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers @{Authorization="Bearer $B"} -ContentType "application/json" -Body '{"name":"Payment Gateway"}'
Invoke-RestMethod -Uri "$U/usage" -Headers @{Authorization="Bearer $B"}
```

### Linux / macOS / Git Bash (curl)
```bash
# Log in as Tenant A (use bob@devsecure.test for Tenant B)
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@technova.test","password":"password123"}'

# Create a project (replace <token> with the token from the login response)
curl -X POST http://localhost:3000/projects \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Customer Portal"}'

# Scan the project (replace <projectId> with the id returned above)
curl -X POST http://localhost:3000/projects/<projectId>/scans \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d @test/sample-lock.json

# Check usage
curl http://localhost:3000/usage -H "Authorization: Bearer <token>"
```

## Acceptance Checks

1. **Normal Usage**: Both tenants can complete the full workflow (create project, upload, scan, view report) on their own data.
2. **Tenant Isolation**: Cross-tenant access attempts return HTTP 404. Data remains strictly isolated and intact.
3. **Monthly Scan Limit**: Starter plan (10 scans) returns HTTP 429 when exhausted. Pro plan (100 scans) succeeds at the same count.

## Test Results and Design Brief
- Test results: [TEST_RESULTS.md](TEST_RESULTS.md)
- PW5 design brief: [PackageGuard_Design_Brief.pdf](PackageGuard_Design_Brief.pdf)

## Backup and Recovery (Practical Works 7–8)

User data is stored in PostgreSQL in the Docker volume `packageguard_pgdata`. Backups are written to `backups/` on the host, outside the volume. Run all scripts from the project root:

| Script | What it does |
|---|---|
| `scripts/backup.ps1` | `pg_dump` of the database → `backups/packageguard_<timestamp>.dump`, prints the snapshot time |
| `scripts/simulate-failure.ps1` | Prints the start time, deletes the data volume and starts the app with a new, empty one |
| `scripts/restore.ps1` | Restores the newest backup (or `-File <path>`) with `pg_restore` and restarts the app |

### Reproducing the experiment (PowerShell)
```powershell
# 0. Clean start
docker compose down -v
docker compose up -d --build --wait

# Helper + login as Tenant A
$U = "http://localhost:3000"
$A = (Invoke-RestMethod -Method Post -Uri "$U/auth/login" -ContentType "application/json" -Body '{"email":"alice@technova.test","password":"password123"}').token
$H = @{Authorization="Bearer $A"}

# 1. Five records, backup, two more records
1..5 | ForEach-Object { Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers $H -ContentType "application/json" -Body "{`"name`":`"Record-$_ (before backup)`"}" }
powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
6..7 | ForEach-Object { Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers $H -ContentType "application/json" -Body "{`"name`":`"Record-$_ (after backup)`"}" }
Invoke-RestMethod -Uri "$U/projects" -Headers $H          # 7 records

# 2. Failure
powershell -ExecutionPolicy Bypass -File scripts\simulate-failure.ps1
Invoke-RestMethod -Uri "$U/projects" -Headers $H          # empty

# 3. Restore and verify
powershell -ExecutionPolicy Bypass -File scripts\restore.ps1
Invoke-RestMethod -Uri "$U/projects" -Headers $H          # Records 1-5 only
Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers $H -ContentType "application/json" -Body '{"name":"Record-8 (after recovery)"}'
Invoke-RestMethod -Uri "$U/projects" -Headers $H          # new record readable
Get-Date -Format "yyyy-MM-dd HH:mm:ss"                    # end of recovery
```

Results, timings and RTO/RPO: [BACKUP_RECOVERY_REPORT.md](BACKUP_RECOVERY_REPORT.md)

## Changes During Implementation

1. **File Upload**: Changed from multipart/form-data to raw JSON body for simpler testing via curl/PowerShell, while maintaining strict server-side JSON validation.
2. **Usage Tracking**: Created a separate `plans` table instead of storing `total_scans` in the `usage` table for better database normalization.
3. **CORS**: Restricted backend CORS explicitly to http://localhost:5173 for security best practices.

## Security Features

- Passwords hashed with bcrypt.
- JWT authentication with 8-hour expiry.
- Strict tenant isolation: every data query is filtered by `org_id` extracted from the verified token.
- Atomic limit enforcement using database `ON CONFLICT` to prevent race conditions.
- Failed scans automatically refund the reserved usage allowance.

## Author
Syed Umair  
N4253c - 522710  
Practical Work 6
