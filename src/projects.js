const express = require('express');
const pool = require('./db');
const router = express.Router();

// Create a project under the caller's organization
router.post('/', async (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name is required' });
  const r = await pool.query(
    'INSERT INTO projects (org_id, name, created_by) VALUES ($1, $2, $3) RETURNING *',
    [req.orgId, name, req.userId]);
  res.status(201).json(r.rows[0]);
});

// List only the caller's own projects
router.get('/', async (req, res) => {
  const r = await pool.query(
    'SELECT * FROM projects WHERE org_id = $1 ORDER BY id', [req.orgId]);
  res.json(r.rows);
});

// Get one project - 404 if it belongs to another organization
router.get('/:id', async (req, res) => {
  const r = await pool.query(
    'SELECT * FROM projects WHERE id = $1 AND org_id = $2', [req.params.id, req.orgId]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Project not found' });
  res.json(r.rows[0]);
});

module.exports = router;