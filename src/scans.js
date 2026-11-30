const express = require('express');
const pool = require('./db');
const router = express.Router();

const currentMonth = () => new Date().toISOString().slice(0, 7); // e.g. '2026-11'

// Valid lock file = object with lockfileVersion and packages/dependencies
function isValidLock(lock) {
  return lock && typeof lock === 'object' && !Array.isArray(lock) &&
    lock.lockfileVersion && (lock.packages || lock.dependencies);
}

// Extract unique name@version entries (lockfile v1, v2, v3)
function extractPackages(lock) {
  const out = new Map();
  if (lock.packages) {
    for (const [path, info] of Object.entries(lock.packages)) {
      if (!path || !info.version) continue; // "" = the root project itself
      const name = info.name || path.split('node_modules/').pop();
      out.set(`${name}@${info.version}`, { name, version: info.version });
    }
  } else {
    const walk = (deps) => {
      for (const [name, info] of Object.entries(deps || {})) {
        if (info.version) out.set(`${name}@${info.version}`, { name, version: info.version });
        walk(info.dependencies);
      }
    };
    walk(lock.dependencies);
  }
  return [...out.values()];
}

async function planInfo(orgId) {
  const r = await pool.query(
    `SELECT o.plan, p.monthly_scan_limit AS "limit",
            COALESCE(u.scans_used, 0) AS used
       FROM organizations o
       JOIN plans p ON p.name = o.plan
       LEFT JOIN usage u ON u.org_id = o.id AND u.month = $2
      WHERE o.id = $1`, [orgId, currentMonth()]);
  const x = r.rows[0];
  return { plan: x.plan, limit: x.limit, used: x.used, remaining: x.limit - x.used };
}

// Upload package-lock.json and start a scan
router.post('/projects/:id/scans', async (req, res) => {
  const orgId = req.orgId, month = currentMonth();

  // 1. Ownership validation
  const p = await pool.query('SELECT id FROM projects WHERE id = $1 AND org_id = $2',
    [req.params.id, orgId]);
  if (!p.rows[0]) return res.status(404).json({ error: 'Project not found' });

  // 2. File validation (invalid file = no scan counted)
  if (!isValidLock(req.body))
    return res.status(400).json({ error: 'INVALID_LOCK_FILE', message: 'Body must be a valid package-lock.json' });

  // 3. Atomic limit check + reservation (one SQL statement)
  const reserve = await pool.query(
    `INSERT INTO usage (org_id, month, scans_used)
     SELECT $1, $2, 1 FROM organizations o JOIN plans pl ON pl.name = o.plan
      WHERE o.id = $1 AND pl.monthly_scan_limit > 0
     ON CONFLICT (org_id, month) DO UPDATE SET scans_used = usage.scans_used + 1
      WHERE usage.scans_used < (SELECT pl.monthly_scan_limit FROM organizations o
                                 JOIN plans pl ON pl.name = o.plan WHERE o.id = $1)
     RETURNING scans_used`, [orgId, month]);

  if (!reserve.rows[0]) {
    const info = await planInfo(orgId);
    return res.status(429).json({
      error: 'MONTHLY_SCAN_LIMIT_REACHED',
      message: 'Your monthly scan allowance has been exhausted.',
      ...info, remaining: 0
    });
  }

  // 4. Run the scan; refund the reserved scan if anything fails
  let scanId = null;
  try {
    const s = await pool.query(
      `INSERT INTO scans (org_id, project_id, status, created_by)
       VALUES ($1, $2, 'running', $3) RETURNING id`, [orgId, req.params.id, req.userId]);
    scanId = s.rows[0].id;

    const pkgs = extractPackages(req.body);
    const matches = await pool.query(
      `SELECT t.package_name, t.version, t.severity, t.reason
         FROM threat_db t
         JOIN unnest($1::text[], $2::text[]) AS p(name, version)
           ON t.package_name = p.name AND t.version = p.version`,
      [pkgs.map(x => x.name), pkgs.map(x => x.version)]);

    for (const f of matches.rows) {
      await pool.query(
        `INSERT INTO findings (scan_id, org_id, package_name, version, severity, reason)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [scanId, orgId, f.package_name, f.version, f.severity, f.reason]);
    }

    await pool.query(
      `UPDATE scans SET status = 'completed', package_count = $1, completed_at = NOW()
        WHERE id = $2`, [pkgs.length, scanId]);

    res.status(201).json({
      scan_id: scanId, status: 'completed',
      packages_scanned: pkgs.length, risky_packages: matches.rows.length,
      findings: matches.rows, usage: await planInfo(orgId)
    });
  } catch (e) {
    if (scanId) await pool.query("UPDATE scans SET status = 'failed' WHERE id = $1", [scanId]);
    await pool.query('UPDATE usage SET scans_used = scans_used - 1 WHERE org_id = $1 AND month = $2',
      [orgId, month]);
    throw e;
  }
});

// Scan history of a project
router.get('/projects/:id/scans', async (req, res) => {
  const p = await pool.query('SELECT id FROM projects WHERE id = $1 AND org_id = $2',
    [req.params.id, req.orgId]);
  if (!p.rows[0]) return res.status(404).json({ error: 'Project not found' });
  const r = await pool.query(
    'SELECT * FROM scans WHERE project_id = $1 AND org_id = $2 ORDER BY id DESC',
    [req.params.id, req.orgId]);
  res.json(r.rows);
});

// Scan report - 404 if the scan belongs to another organization
router.get('/scans/:id', async (req, res) => {
  const s = await pool.query('SELECT * FROM scans WHERE id = $1 AND org_id = $2',
    [req.params.id, req.orgId]);
  if (!s.rows[0]) return res.status(404).json({ error: 'Scan not found' });
  const f = await pool.query(
    'SELECT package_name, version, severity, reason FROM findings WHERE scan_id = $1 AND org_id = $2',
    [req.params.id, req.orgId]);
  res.json({ scan: s.rows[0], findings: f.rows });
});

// Usage and monthly limit
router.get('/usage', async (req, res) => {
  res.json({ month: currentMonth(), ...(await planInfo(req.orgId)) });
});

module.exports = router;