const crypto = require('crypto');
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DEFAULT_OFFICE = {
  name: 'Municipal Social Welfare and Development Office',
  address: '',
  email: '',
  phone: '',
};

const DEFAULT_SETTINGS = {
  office: DEFAULT_OFFICE,
  reports: { default_period: '30' },
  notifications: {
    email_enabled: false,
    sms_enabled: false,
    email_recipient: '',
    sms_recipient: '',
  },
};

function createDbPoolFromEnv() {
  const host = (process.env.DB_HOST || '127.0.0.1').trim();
  const port = Number(process.env.DB_PORT) || 3306;
  const database = (process.env.DB_DATABASE || 'mswdo_portal').trim();
  const user = (process.env.DB_USERNAME || 'root').trim();
  const password = process.env.DB_PASSWORD ?? '';

  return mysql.createPool({
    host,
    port,
    database,
    user,
    password,
    waitForConnections: true,
    connectionLimit: 10,
    connectTimeout: 5000,
  });
}

function sanitizeUser(row) {
  if (!row) return null;
  const { password, remember_token, ...safe } = row;
  if (typeof safe.permissions === 'string') {
    try {
      safe.permissions = JSON.parse(safe.permissions);
    } catch {
      safe.permissions = null;
    }
  }
  safe.is_active = Boolean(safe.is_active);
  return safe;
}

async function createToken(db, userId, name) {
  const plainText = crypto.randomBytes(20).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(plainText).digest('hex');
  const now = new Date();
  const [result] = await db.execute(
    `INSERT INTO personal_access_tokens
     (tokenable_type, tokenable_id, name, token, abilities, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['App\\Models\\User', userId, name, tokenHash, '["*"]', now, now]
  );
  return `${result.insertId}|${plainText}`;
}

function createApiRouter(customDb = null) {
  const router = express.Router();
  const db = customDb || createDbPoolFromEnv();

  router.use(express.json());
  router.use(express.urlencoded({ extended: true }));

  const authenticate = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Unauthenticated.' });
      }
      const rawToken = authHeader.slice(7).trim();
      const parts = rawToken.split('|');
      const plain = parts.length === 2 ? parts[1] : rawToken;
      const tokenHash = crypto.createHash('sha256').update(plain).digest('hex');

      const [tokens] = await db.execute(
        'SELECT id, tokenable_id FROM personal_access_tokens WHERE token = ? LIMIT 1',
        [tokenHash]
      );
      if (!tokens.length) {
        return res.status(401).json({ message: 'Unauthenticated.' });
      }
      const [users] = await db.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [
        tokens[0].tokenable_id,
      ]);
      if (!users.length) {
        return res.status(401).json({ message: 'Unauthenticated.' });
      }
      req.user = sanitizeUser(users[0]);
      req.tokenId = tokens[0].id;
      return next();
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service unavailable.',
        error: err.code || err.message,
      });
    }
  };

  const requireRole = (roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role) || !req.user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized.',
      });
    }
    return next();
  };

  router.get('/health', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      return res.json({ status: 'ok', api: 'express', database: 'connected' });
    } catch (err) {
      return res.status(503).json({
        status: 'degraded',
        api: 'express',
        database: 'disconnected',
        error: err.code || err.message,
      });
    }
  });

  router.get('/test', (_req, res) => {
    res.json({
      success: true,
      message: 'MSWDO Online Service Portal API is working!',
    });
  });

  router.get('/office-profile', async (_req, res) => {
    try {
      const [rows] = await db.query(
        'SELECT settings FROM system_settings WHERE id = 1 LIMIT 1'
      );
      let settings = {};
      if (rows.length && rows[0].settings) {
        settings =
          typeof rows[0].settings === 'string'
            ? JSON.parse(rows[0].settings)
            : rows[0].settings;
      }
      const office = { ...DEFAULT_OFFICE, ...(settings.office || {}) };
      return res.json({ success: true, data: office });
    } catch (_err) {
      return res.json({ success: true, data: DEFAULT_OFFICE });
    }
  });

  router.get('/services', async (_req, res) => {
    try {
      const [rows] = await db.query(
        'SELECT * FROM services WHERE is_active = 1 ORDER BY created_at DESC'
      );
      return res.json({ success: true, data: rows });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Unable to load available services.',
        data: [],
        error: err.code || err.message,
      });
    }
  });

  router.get('/services/:id', async (req, res) => {
    try {
      const [rows] = await db.execute('SELECT * FROM services WHERE id = ? LIMIT 1', [
        req.params.id,
      ]);
      if (!rows.length) {
        return res.status(404).json({ success: false, message: 'Service not found.' });
      }
      return res.json({ success: true, data: rows[0] });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Unable to load service.',
        error: err.code || err.message,
      });
    }
  });

  router.get('/announcements', async (_req, res) => {
    try {
      const [rows] = await db.query(
        'SELECT * FROM announcements WHERE is_published = 1 ORDER BY published_at DESC, created_at DESC'
      );
      return res.json({ success: true, data: rows });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Unable to load current announcements.',
        data: [],
        error: err.code || err.message,
      });
    }
  });

  router.post('/client/register', async (req, res) => {
    const { name, email, contact_number, address, password, password_confirmation } =
      req.body || {};

    const errors = {};
    if (!name || !String(name).trim()) errors.name = ['The name field is required.'];
    if (!email || !String(email).trim()) {
      errors.email = ['The email field is required.'];
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
      errors.email = ['The email field must be a valid email address.'];
    }
    if (!password) {
      errors.password = ['The password field is required.'];
    } else if (String(password).length < 8) {
      errors.password = ['The password field must be at least 8 characters.'];
    } else if (
      password_confirmation !== undefined &&
      password !== password_confirmation
    ) {
      errors.password = ['The password field confirmation does not match.'];
    }

    if (Object.keys(errors).length > 0) {
      const firstMsg = Object.values(errors)[0][0];
      return res.status(422).json({ message: firstMsg, errors });
    }

    try {
      const cleanEmail = String(email).trim().toLowerCase();
      const [existing] = await db.execute(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (existing.length > 0) {
        return res.status(422).json({
          message: 'The email has already been taken.',
          errors: { email: ['The email has already been taken.'] },
        });
      }

      const hashedPassword = await bcrypt.hash(String(password), 12);
      const now = new Date();
      const [result] = await db.execute(
        `INSERT INTO users
         (name, email, password, role, contact_number, address, is_active, created_at, updated_at)
         VALUES (?, ?, ?, 'client', ?, ?, 1, ?, ?)`,
        [
          String(name).trim(),
          cleanEmail,
          hashedPassword,
          contact_number ? String(contact_number).trim() : null,
          address ? String(address).trim() : null,
          now,
          now,
        ]
      );

      const [users] = await db.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [
        result.insertId,
      ]);
      const user = sanitizeUser(users[0]);
      const token = await createToken(db, user.id, 'client-token');

      return res.status(201).json({
        success: true,
        message: 'Client registration successful.',
        data: { user, token },
      });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Registration failed due to database error.',
        error: err.code || err.message,
      });
    }
  });

  router.post('/client/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(422).json({
        message: 'Email and password are required.',
      });
    }
    try {
      const [users] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [
        String(email).trim().toLowerCase(),
      ]);
      if (!users.length || !(await bcrypt.compare(String(password), users[0].password))) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password.',
        });
      }
      const user = sanitizeUser(users[0]);
      if (user.role !== 'client' || !user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'This account cannot access the client portal.',
        });
      }
      const token = await createToken(db, user.id, 'client-token');
      return res.json({
        success: true,
        message: 'Client login successful.',
        data: { user, token },
      });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Login failed due to database error.',
        error: err.code || err.message,
      });
    }
  });

  router.post('/staff/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(422).json({
        message: 'Email and password are required.',
      });
    }
    try {
      const [users] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [
        String(email).trim().toLowerCase(),
      ]);
      if (!users.length || !(await bcrypt.compare(String(password), users[0].password))) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password.',
        });
      }
      const user = sanitizeUser(users[0]);
      if (!['staff', 'admin'].includes(user.role) || !user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Unauthorized. Staff access only.',
        });
      }
      const token = await createToken(db, user.id, 'staff-token');
      return res.json({
        success: true,
        message: 'Staff login successful.',
        data: { user, token },
      });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Login failed due to database error.',
        error: err.code || err.message,
      });
    }
  });

  router.post('/client/logout', authenticate, async (req, res) => {
    await db.execute('DELETE FROM personal_access_tokens WHERE id = ?', [req.tokenId]);
    return res.json({ success: true, message: 'Client logout successful.' });
  });

  router.get('/client/profile', authenticate, requireRole(['client']), (req, res) => {
    return res.json({ success: true, data: req.user });
  });

  router.get(
    '/client/service-requests',
    authenticate,
    requireRole(['client']),
    async (req, res) => {
      try {
        const [rows] = await db.execute(
          `SELECT sr.*, s.service_name
           FROM service_requests sr
           LEFT JOIN services s ON s.id = sr.service_id
           WHERE sr.user_id = ?
           ORDER BY sr.created_at DESC`,
          [req.user.id]
        );
        return res.json({ success: true, data: rows });
      } catch (err) {
        return res.status(503).json({
          success: false,
          message: 'Unable to load service requests.',
          data: [],
          error: err.code || err.message,
        });
      }
    }
  );

  router.post('/track-request', async (req, res) => {
    const { reference_number } = req.body || {};
    if (!reference_number) {
      return res.status(422).json({ message: 'Reference number is required.' });
    }
    try {
      const [rows] = await db.execute(
        `SELECT sr.*, s.service_name
         FROM service_requests sr
         LEFT JOIN services s ON s.id = sr.service_id
         WHERE sr.reference_number = ?
         LIMIT 1`,
        [String(reference_number).trim()]
      );
      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: 'No service request found for that reference number.',
        });
      }
      return res.json({ success: true, data: rows[0] });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Unable to track request.',
        error: err.code || err.message,
      });
    }
  });

  router.post('/staff/logout', authenticate, async (req, res) => {
    await db.execute('DELETE FROM personal_access_tokens WHERE id = ?', [req.tokenId]);
    return res.json({ success: true, message: 'Staff logout successful.' });
  });

  router.get(
    '/staff/profile',
    authenticate,
    requireRole(['staff', 'admin']),
    (req, res) => {
      return res.json({ success: true, data: req.user });
    }
  );

  router.get(
    '/admin/settings',
    authenticate,
    requireRole(['admin']),
    async (_req, res) => {
      try {
        const [rows] = await db.query(
          'SELECT settings FROM system_settings WHERE id = 1 LIMIT 1'
        );
        const stored =
          rows.length && rows[0].settings
            ? typeof rows[0].settings === 'string'
              ? JSON.parse(rows[0].settings)
              : rows[0].settings
            : {};
        return res.json({
          success: true,
          data: {
            office: { ...DEFAULT_SETTINGS.office, ...(stored.office || {}) },
            reports: { ...DEFAULT_SETTINGS.reports, ...(stored.reports || {}) },
            notifications: {
              ...DEFAULT_SETTINGS.notifications,
              ...(stored.notifications || {}),
            },
          },
        });
      } catch (err) {
        return res.status(503).json({
          success: false,
          message: 'Unable to load settings.',
          error: err.code || err.message,
        });
      }
    }
  );

  router.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API endpoint not found.',
    });
  });

  return router;
}

module.exports = { createApiRouter, DEFAULT_OFFICE };
