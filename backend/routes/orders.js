// Commandes : checkout simulé payé avec le solde (cashback, stock, inventaire) et historique.
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const { CASHBACK_RATE, CASHBACK_RATE_PREMIUM } = require('../lib/premium');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const toCents = v => Math.round(Number(v) * 100);

function parseItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'Empty cart');
  const merged = new Map();
  for (const it of items) {
    const key = `${it.type}-${it.id}`;
    merged.set(key, { type: it.type, id: it.id, qty: (merged.get(key)?.qty || 0) + Number(it.qty) });
  }
  return [...merged.values()];
}

router.post('/', requireAuth, async (req, res, next) => {
  const uid = req.session.userId;
  let conn;
  try {
    const items = parseItems(req.body?.items);
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [[user]] = await conn.query(
      'SELECT balance, cashback_balance FROM users WHERE id_user = ? FOR UPDATE', [uid]);
    const [[sub]] = await conn.query(
      `SELECT 1 AS ok FROM subscriptions WHERE id_user = ? AND status = 'active'
       AND CURDATE() BETWEEN start_date AND end_date LIMIT 1`, [uid]);
    const isPremium = !!sub;

    let totalCents = 0;
    const lines = [];
    for (const it of items) {
      if (it.type === 'pen') {
        const [[p]] = await conn.query(
          'SELECT price, stock, name FROM pens WHERE id_pen = ? AND active = TRUE AND is_standard = TRUE FOR UPDATE', [it.id]);
        if (!p) throw new HttpError(400, 'Unknown pen');
        if (p.stock < it.qty) throw new HttpError(409, `Not enough stock for ${p.name}`);
        lines.push({ ...it, unit: toCents(p.price) });
      } else if (it.type === 'booster') {
        const [[b]] = await conn.query(
          'SELECT price, premium_price FROM boosters WHERE id_booster = ? AND active = TRUE', [it.id]);
        if (!b) throw new HttpError(400, 'Unknown booster');
        lines.push({ ...it, unit: toCents(isPremium ? b.premium_price : b.price) });
      } else {
        throw new HttpError(400, 'Unknown item type');
      }
      totalCents += lines.at(-1).unit * it.qty;
    }

    const cashbackCents = toCents(user.cashback_balance);
    const usedCents = req.body?.useCashback ? Math.min(cashbackCents, totalCents) : 0;
    const paidCents = totalCents - usedCents;
    if (paidCents > toCents(user.balance)) throw new HttpError(402, 'Insufficient balance');
    const earnedCents = Math.floor(paidCents * (isPremium ? CASHBACK_RATE_PREMIUM : CASHBACK_RATE));

    const [order] = await conn.query(
      `INSERT INTO orders (id_user, total, cashback_earned, cashback_used, status)
       VALUES (?, ?, ?, ?, 'paid')`, [uid, paidCents / 100, earnedCents / 100, usedCents / 100]);

    for (const l of lines) {
      if (l.type === 'pen') {
        await conn.query('INSERT INTO order_pens (id_order, id_pen, quantity, unit_price) VALUES (?, ?, ?, ?)',
          [order.insertId, l.id, l.qty, l.unit / 100]);
        await conn.query('UPDATE pens SET stock = stock - ? WHERE id_pen = ?', [l.qty, l.id]);
        await conn.query(
          `INSERT INTO collection (id_user, id_pen, quantity, origin) VALUES (?, ?, ?, 'purchase')
           ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, [uid, l.id, l.qty]);
      } else {
        await conn.query('INSERT INTO order_boosters (id_order, id_booster, quantity, unit_price) VALUES (?, ?, ?, ?)',
          [order.insertId, l.id, l.qty, l.unit / 100]);
        await conn.query(
          `INSERT INTO user_boosters (id_user, id_booster, quantity) VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, [uid, l.id, l.qty]);
      }
    }

    await conn.query(
      `UPDATE users SET balance = balance - ?,
                        cashback_balance = cashback_balance - ? + ?
       WHERE id_user = ?`, [paidCents / 100, usedCents / 100, earnedCents / 100, uid]);

    await conn.commit();
    res.status(201).json({
      orderId: order.insertId,
      total: totalCents / 100, cashbackUsed: usedCents / 100,
      paid: paidCents / 100, cashbackEarned: earnedCents / 100,
      newBalance: (toCents(user.balance) - paidCents) / 100,
    });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT id_order AS id, total, cashback_earned AS cashbackEarned, cashback_used AS cashbackUsed,
              status, created_at AS createdAt
       FROM orders WHERE id_user = ? ORDER BY created_at DESC`, [req.session.userId]);
    res.json(rows);
  } catch (e) { next(e); }
});

module.exports = router;
