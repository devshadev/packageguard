# PackageGuard API

Multi-tenant SaaS backend for scanning npm project dependencies for known malicious or vulnerable packages.

## Tech Stack
- **Runtime**: Node.js 20
- **Framework**: Express.js
- **Database**: PostgreSQL 16
- **Authentication**: JWT with bcrypt password hashing
- **Containerization**: Docker + Docker Compose

## Project Structure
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
├── test/
│   ├── sample-lock.json   # Valid package-lock with risky packages
│   └── invalid-lock.json  # Invalid file for testing
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md

## How to Build and Start

1. Ensure Docker Desktop is running.
2. Open a terminal in the project root directory.
3. Run:
   docker compose up --build

The API will be available at http://localhost:3000.
The database auto-initializes with test data on the first start.

To reset the database completely:
   docker compose down -v
   docker compose up --build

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
- POST /auth/register : Register new organization
- POST /auth/login : Login and receive JWT token

**Projects**
- POST /projects : Create project (requires auth)
- GET /projects : List projects for authenticated org
- GET /projects/:id : Get specific project (404 if not owned)

**Scans**
- POST /projects/:id/scans : Upload package-lock.json (as JSON body) and scan
- GET /projects/:id/scans : List scan history
- GET /scans/:id : Get scan report with findings

**Usage**
- GET /usage : Check monthly scan usage and limit

## Example Usage

# 1. Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@technova.test","password":"password123"}'

# 2. Scan project (replace <token> with the token from step 1)
curl -X POST http://localhost:3000/projects/1/scans \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d @test/sample-lock.json

## Acceptance Checks

1. **Normal Usage**: Both tenants can complete the full workflow (create project, upload, scan, view report) on their own data.
2. **Tenant Isolation**: Cross-tenant access attempts return HTTP 404. Data remains strictly isolated and intact.
3. **Monthly Scan Limit**: Starter plan (10 scans) returns HTTP 429 when exhausted. Pro plan (100 scans) succeeds at the same count.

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