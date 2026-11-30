const express = require('express');
const pool = require('./db');
const { router: authRouter, requireAuth } = require('./auth');
const cors = require('cors');


const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));

app.get('/health', async (req, res) => {
  const r = await pool.query('SELECT NOW()');
  res.json({ status: 'ok', db_time: r.rows[0].now });
});

app.use('/auth', authRouter);
app.use('/projects', requireAuth, require('./projects'));
app.use('/', requireAuth, require('./scans'));

// Test route: shows which tenant the token belongs to
app.get('/me', requireAuth, async (req, res) => {
  const r = await pool.query(
    'SELECT o.id, o.name, o.plan FROM organizations o WHERE o.id = $1', [req.orgId]);
  res.json({ user_id: req.userId, organization: r.rows[0] });
});

// Catch errors so the server doesn't crash
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ error: 'INVALID_LOCK_FILE', message: 'File is not valid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(3000, () => console.log('PackageGuard running on port 3000'));