const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const router = express.Router();
const SECRET = process.env.JWT_SECRET;

// Register a new organization + its first user (always starts on Starter)
router.post('/register', async (req, res) => {
  const { orgName, email, password } = req.body || {};
  if (!orgName || !email || !password)
    return res.status(400).json({ error: 'orgName, email and password are required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const org = await client.query(
      "INSERT INTO organizations (name, plan) VALUES ($1, 'Starter') RETURNING id", [orgName]);
    const hash = await bcrypt.hash(password, 10);
    await client.query(
      'INSERT INTO users (org_id, email, password_hash) VALUES ($1, $2, $3)',
      [org.rows[0].id, email, hash]);
    await client.query('COMMIT');
    res.status(201).json({ message: 'Organization registered', org_id: org.rows[0].id });
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23505') return res.status(409).json({ error: 'Email already exists' });
    throw e;
  } finally {
    client.release();
  }
});

// Login -> signed token containing user_id and org_id
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const r = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = r.rows[0];
  if (!user || !(await bcrypt.compare(password || '', user.password_hash)))
    return res.status(401).json({ error: 'Invalid email or password' });

  const token = jwt.sign({ user_id: user.id, org_id: user.org_id }, SECRET, { expiresIn: '8h' });
  res.json({ token });
});

// Middleware: verifies the token and sets req.orgId / req.userId.
// The tenant ALWAYS comes from the verified token, never from the request.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const payload = jwt.verify(token, SECRET);
    req.orgId = payload.org_id;
    req.userId = payload.user_id;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { router, requireAuth };