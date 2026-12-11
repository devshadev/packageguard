# PackageGuard – Backup and Recovery Report (Practical Works 7–8)

Experiment run locally in Docker on 2026-12-11. Times are local (UTC+3); `created_at` values in API output are UTC (local − 3 h).

## Where user data is stored

All user data (organizations, users, projects, scans, findings, usage) is stored in **PostgreSQL**, in the Docker volume `packageguard_pgdata`. The application has no separate file storage, so the database is the only component that needs a backup.

The backup (`scripts/backup.ps1`) runs `pg_dump` inside the database container and copies the dump to the `backups/` folder on the host machine, outside the Docker volume, so it survives if the volume is lost.

## Practical Work 7: Backup

**Records created before the backup** (Tenant A, `alice@technova.test`):

| ID | Name | Created (UTC) |
|---|---|---|
| 1 | Record-1 (before backup) | 18:12:23.564 |
| 2 | Record-2 (before backup) | 18:12:23.647 |
| 3 | Record-3 (before backup) | 18:12:23.688 |
| 4 | Record-4 (before backup) | 18:12:23.740 |
| 5 | Record-5 (before backup) | 18:12:23.797 |

**Backup:** `backups/packageguard_2026-12-11_21-12-29.dump`, **snapshot time 2026-12-11 21:12:29**

**Records created after the backup:**

| ID | Name | Created (UTC) |
|---|---|---|
| 6 | Record-6 (after backup) | 18:12:39.647 |
| 7 | Record-7 (after backup) | 18:12:39.748 |

**Verification:** `GET /projects` returned all seven records (IDs 1–7) with HTTP 200.

## Practical Work 8: Failure and recovery

| Step | Command / request | Result |
|---|---|---|
| 1. Simulate failure | `scripts/simulate-failure.ps1` (`docker compose down -v` + `up`) | Volume `packageguard_pgdata` removed and recreated empty |
| 2. Check data | `GET /projects` | HTTP 200, `[]`: all previous records unavailable |
| 3. Restore | `scripts/restore.ps1` (`pg_restore --clean` + app restart) | Restore complete at 21:15:00 |
| 4. Read original records | `GET /projects` | HTTP 200, exactly Record-1 … Record-5, same IDs, names and timestamps as before the backup |
| 5. Check lost record | `GET /projects/6` | HTTP 404 `Project not found`: Record-6 and Record-7 are absent |
| 6. Write new record | `POST /projects` `{"name":"Record-8 (after recovery)"}` | HTTP 201, assigned ID 6 |
| 7. Read new record | `GET /projects/6` | HTTP 200, `Record-8 (after recovery)` |
| 8. Verification finished | `Get-Date` | 21:15:57 |

Note: `restore.ps1` was executed twice by mistake; the second run restored the same backup again and did not affect the result.

## Measurements

| Event | Time |
|---|---|
| Backup snapshot | 21:12:29 |
| Failure simulation start* | 21:14:04 |
| Read and write verified | 21:15:57 |

\*The new empty volume was created at 18:14:06 UTC (21:14:06 local, from `docker volume inspect`). Stopping the containers and removing the old volume took about 2 s before that, so the failure started at approximately 21:14:04.

| Result | Value |
|---|---|
| **Recovery time** (failure start → read and write verified) | **1 min 53 s** |
| **Potential data loss window** (snapshot → failure start) | **1 min 35 s** |
| **Records actually lost** | **2** (Record-6, Record-7) |

## Why exactly five records were recovered

The backup is a snapshot of the database at 21:12:29. At that moment only Records 1–5 existed. Records 6 and 7 were created ten seconds later, so they were never in the backup and were lost with the volume.

## RTO and RPO

| Objective | Proposed target | Measured | Met? |
|---|---|---|---|
| **RTO** (max time to restore service) | 15 minutes | 1 min 53 s | Yes |
| **RPO** (max period of data loss) | 1 hour, with hourly scheduled backups | 1 min 35 s | Yes |

**RTO:** recovery needs only three scripted steps (start a clean store, restore, restart the app), so 15 minutes leaves enough time to notice the failure and act. The measured 1 min 53 s is well inside it.

**RPO:** with a backup every hour, at most one hour of data can be lost. In this experiment the failure happened 1 min 35 s after the backup, so the loss window was well under one hour. In general, the maximum data loss equals the time between backups.

## Effect of backup frequency

The data loss window is the time between the last backup and the failure, so its maximum equals the backup interval:

| Backup frequency | Maximum data loss |
|---|---|
| Daily | up to 24 hours |
| Hourly | up to 1 hour |
| Every 5 minutes | up to 5 minutes |
| Continuous (PostgreSQL WAL archiving) | seconds |

More frequent backups reduce potential data loss but use more storage and system resources. Had a second backup been taken after Records 6 and 7 were created, no records would have been lost.
