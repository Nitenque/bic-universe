// Abonnement Premium : offre (prix + avantages) et achat payé avec le solde.
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const P = require('../lib/premium');

const toCents = v => Math.round(Number(v) * 100);

// Offre affichée sur le site (les chiffres viennent de lib/premium.js)
router.get('/', (req, res) => {
  res.json({
    price: P.PREMIUM_PRICE,
    days: P.PREMIUM_DAYS,
    cashback: { standard: P.CASHBACK_RATE, premium: P.CASHBACK_RATE_PREMIUM },
    fee: { standard: P.FEE_RATE, premium: P.FEE_RATE_PREMIUM },
  });
});

// Achat : débite le solde puis crée l'abonnement, ou le prolonge s'il est déjà actif.
router.post('/subscribe', requireAuth, async (req, res, next) => {
  const uid = req.session.userId;
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [[user]] = await conn.query('SELECT balance FROM users WHERE id_user = ? FOR UPDATE', [uid]);
    if (toCents(user.balance) < toCents(P.PREMIUM_PRICE)) {
      await conn.rollback();
      return res.status(402).json({ error: 'Insufficient balance' });
    }

    const [[current]] = await conn.query(
      `SELECT id_subscription FROM subscriptions
       WHERE id_user = ? AND status = 'active' AND end_date >= CURDATE()
       ORDER BY end_date DESC LIMIT 1 FOR UPDATE`, [uid]);

    if (current) {
      await conn.query(
        'UPDATE subscriptions SET end_date = DATE_ADD(end_date, INTERVAL ? DAY) WHERE id_subscription = ?',
        [P.PREMIUM_DAYS, current.id_subscription]);
    } else {
      await conn.query(
        `INSERT INTO subscriptions (id_user, start_date, end_date)
         VALUES (?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL ? DAY))`, [uid, P.PREMIUM_DAYS]);
    }

    await conn.query('UPDATE users SET balance = balance - ? WHERE id_user = ?', [P.PREMIUM_PRICE, uid]);
    await conn.commit();
    res.json({ ok: true, extended: !!current });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
