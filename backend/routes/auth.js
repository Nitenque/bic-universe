// Authentification : inscription, connexion, déconnexion et profil de l'utilisateur connecté.
const router = require('express').Router();
const bcrypt = require('bcrypt');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function getPublicUser(id) {
  const [rows] = await db.query(
    `SELECT u.id_user AS id, u.email, u.first_name AS firstName, u.role,
            u.balance, u.cashback_balance AS cashback,
            EXISTS(SELECT 1 FROM subscriptions s
                   WHERE s.id_user = u.id_user AND s.status = 'active'
                     AND CURDATE() BETWEEN s.start_date AND s.end_date) AS isPremium,
            (SELECT DATE_FORMAT(MAX(s.end_date), '%Y-%m-%d') FROM subscriptions s
             WHERE s.id_user = u.id_user AND s.status = 'active' AND s.end_date >= CURDATE()) AS premiumUntil
     FROM users u WHERE u.id_user = ?`, [id]);
  const u = rows[0];
  return u ? { ...u, isPremium: !!u.isPremium, balance: Number(u.balance), cashback: Number(u.cashback) } : null;
}

function openSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate(err => {
      if (err) return reject(err);
      req.session.userId = user.id_user;
      req.session.role = user.role;
      resolve();
    });
  });
}

router.post('/register', async (req, res, next) => {
  try {
    const { email, password, firstName } = req.body || {};
    if (!EMAIL_RE.test(email || '')) return res.status(400).json({ error: 'Invalid email' });
    if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const [exists] = await db.query('SELECT 1 FROM users WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ error: 'Email already used' });

    const hash = await bcrypt.hash(password, 12);
    const [r] = await db.query(
      'INSERT INTO users (email, password_hash, first_name) VALUES (?, ?, ?)',
      [email, hash, firstName || null]);

    await openSession(req, { id_user: r.insertId, role: 'client' });
    res.status(201).json(await getPublicUser(r.insertId));
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const [rows] = await db.query('SELECT id_user, password_hash, role FROM users WHERE email = ?', [email || '']);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    await openSession(req, user);
    res.json(await getPublicUser(user.id_user));
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('bic.sid');
    res.json({ ok: true });
  });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try { res.json(await getPublicUser(req.session.userId)); } catch (e) { next(e); }
});

module.exports = router;
