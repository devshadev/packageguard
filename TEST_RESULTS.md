# PackageGuard – Test Results (Practical Work 6)

All checks were run against the containerised application (`docker compose up --build`) on 2026-12-10, using PowerShell `Invoke-WebRequest` against `http://localhost:3000`.

**Test tenants**

| Tenant | Organization | Account | Plan | Project used |
|---|---|---|---|---|
| A | TechNova Solutions | alice@technova.test / password123 | Starter (10 scans/month) | project 1 |
| B | DevSecure Technologies | bob@devsecure.test / password123 | Pro (100 scans/month) | project 3 |

---

## Check 1 – Normal use

**Starting condition:** Both tenants logged in, 0 scans used this month.
**Action:** Each tenant creates a project, uploads `test/sample-lock.json`, opens the scan report and checks usage.

| Step | Request | Expected | Actual | Result |
|---|---|---|---|---|
| A creates project | `POST /projects` (token A) | 201 | 201, `org_id: 1` | Pass |
| A scans | `POST /projects/1/scans` (token A) | 201, 3 findings | 201, 6 packages, 3 risky (expresss, lodash, minimist) | Pass |
| A views report | `GET /scans/1` (token A) | 200 with findings | 200, 3 findings | Pass |
| A usage | `GET /usage` (token A) | 1/10 | `used: 1, remaining: 9` | Pass |
| B creates project | `POST /projects` (token B) | 201 | 201, `org_id: 2` | Pass |
| B scans | `POST /projects/3/scans` (token B) | 201, 3 findings | 201, 6 packages, 3 risky | Pass |
| B views report | `GET /scans/2` (token B) | 200 with findings | 200, 3 findings | Pass |
| B usage | `GET /usage` (token B) | 1/100 | `used: 1, remaining: 99` | Pass |


---

## Check 2 – Tenant isolation

**Starting condition:** Both tenants have their own projects and scans.
**Action:** B creates a scan and reads it; A requests the same scan with its own token; B reads it again.

| Step | Request | Expected | Actual | Result |
|---|---|---|---|---|
| B creates scan | `POST /projects/3/scans` (token B) | 201 | 201, `scan_id: 3` | Pass |
| B reads scan | `GET /scans/3` (token B) | 200 | 200, full report | Pass |
| A reads B's scan | `GET /scans/3` (token A) | Rejected, no data | **404** `{"error":"Scan not found"}` | Pass |
| B reads scan again | `GET /scans/3` (token B) | 200, unchanged | 200, identical to step 2 (same timestamps and findings) | Pass |

Additional observation: B's request to scan project 2 (which belongs to A) was also rejected with **404 Project not found**, and no scan was counted for B.


---

## Check 3 – Plan limit

**Starting condition:** A has used 1 of 10 scans (Starter); B has used 2 of 100 (Pro).
**Action:** A scans up to its limit and attempts one more; B performs the same number of scans.

| Step | Request | Expected | Actual | Result |
|---|---|---|---|---|
| A does 9 more scans | `POST /projects/1/scans` ×9 (token A) | 201 each | 201 ×9 | Pass |
| A usage | `GET /usage` (token A) | 10/10 | `used: 10, remaining: 0` | Pass |
| A scan count | `GET /projects/1/scans` (token A) | 10 | 10 | Pass |
| A's 11th scan | `POST /projects/1/scans` (token A) | 429, not executed | **429** `MONTHLY_SCAN_LIMIT_REACHED` | Pass |
| A usage after | `GET /usage` (token A) | still 10/10 | `used: 10, remaining: 0` | Pass |
| A scan count after | `GET /projects/1/scans` (token A) | still 10 | 10 | Pass |
| B does 8 more scans | `POST /projects/3/scans` ×8 (token B) | 201 each | 201 ×8 | Pass |
| B's 11th scan | `POST /projects/3/scans` (token B) | 201 | **201**, `scan_id: 21` | Pass |
| B usage | `GET /usage` (token B) | 11/100 | `used: 11, remaining: 89` | Pass |


---

## Summary

| Check | Result |
|---|---|
| Normal use | Pass |
| Tenant isolation | Pass |
| Plan limit | Pass |
