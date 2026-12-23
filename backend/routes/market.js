// Marketplace : annonces de revente entre clients, achat, annulation et suivi de ses ventes.
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const { FEE_RATE, FEE_RATE_PREMIUM } = require('../lib/premium');
const MIN_PRICE = 0.5;

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const toCents = v => Math.round(Number(v) * 100);

async function inTransaction(res, next, fn) {
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    res.json(result);
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    next(e);
  } finally {
    if (conn) conn.release();
  }
}

async function isPremium(conn, uid) {
  const [[sub]] = await conn.query(
    `SELECT 1 AS ok FROM subscriptions WHERE id_user = ? AND status = 'active'
     AND CURDATE() BETWEEN start_date AND end_date LIMIT 1`, [uid]);
  return !!sub;
}

async function addToCollection(conn, uid, penId, qty, origin) {
  await conn.query(
    `INSERT INTO collection (id_user, id_pen, quantity, origin) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, [uid, penId, qty, origin]);
}

router.get('/', async (req, res, next) => {
  try {
    const uid = req.session.userId || null;
    const [rows] = await db.query(
      `SELECT l.id_listing AS id, l.quantity, l.unit_price AS price, l.created_at AS createdAt,
              l.id_seller AS sellerId, COALESCE(u.first_name, 'Collector') AS seller,
              p.id_pen AS penId, p.name, p.description, p.model_3d AS model,
              r.label AS rarity, r.color AS rarityColor,
              (SELECT s.unit_price FROM market_sales s WHERE s.id_pen = p.id_pen
               ORDER BY s.sold_at DESC LIMIT 1) AS lastSale
       FROM listings l
       JOIN users u    ON u.id_user = l.id_seller
       JOIN pens p     ON p.id_pen = l.id_pen
       JOIN rarities r ON r.id_rarity = p.id_rarity
       WHERE l.status = 'active' AND l.quantity > 0
       ORDER BY l.created_at DESC`);
    res.json(rows.map(l => ({
      ...l, price: Number(l.price), lastSale: l.lastSale != null ? Number(l.lastSale) : null,
      isMine: l.sellerId === uid,
    })));
  } catch (e) { next(e); }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT l.id_listing AS id, l.quantity, l.unit_price AS price, l.status,
              l.created_at AS createdAt, l.closed_at AS closedAt, p.name,
              r.label AS rarity, r.color AS rarityColor,
              COALESCE((SELECT SUM(s.quantity) FROM market_sales s WHERE s.id_listing = l.id_listing), 0) AS sold,
              COALESCE((SELECT SUM(s.quantity * s.unit_price - s.fee) FROM market_sales s WHERE s.id_listing = l.id_listing), 0) AS earned
       FROM listings l
       JOIN pens p     ON p.id_pen = l.id_pen
       JOIN rarities r ON r.id_rarity = p.id_rarity
       WHERE l.id_seller = ?
       ORDER BY l.created_at DESC`, [req.session.userId]);
    res.json(rows.map(l => ({ ...l, price: Number(l.price), sold: Number(l.sold), earned: Number(l.earned) })));
  } catch (e) { next(e); }
});

router.get('/fee', requireAuth, async (req, res, next) => {
  try {
    const premium = await isPremium(db, req.session.userId);
    res.json({ rate: premium ? FEE_RATE_PREMIUM : FEE_RATE, minPrice: MIN_PRICE });
  } catch (e) { next(e); }
});

router.post('/', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const penId = Number(req.body?.penId);
  const qty = Number(req.body?.quantity);
  const price = Number(req.body?.price);
  if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Invalid quantity');
  if (!(price >= MIN_PRICE)) throw new HttpError(400, `Minimum price is ${MIN_PRICE.toFixed(2)} €`);

  const [[owned]] = await conn.query(
    'SELECT quantity FROM collection WHERE id_user = ? AND id_pen = ? FOR UPDATE', [uid, penId]);
  if (!owned || owned.quantity < qty) throw new HttpError(409, 'You do not own enough of this pen');

  if (owned.quantity === qty) {
    await conn.query('DELETE FROM collection WHERE id_user = ? AND id_pen = ?', [uid, penId]);
  } else {
    await conn.query('UPDATE collection SET quantity = quantity - ? WHERE id_user = ? AND id_pen = ?', [qty, uid, penId]);
  }
  const [r] = await conn.query(
    'INSERT INTO listings (id_seller, id_pen, quantity, unit_price) VALUES (?, ?, ?, ?)',
    [uid, penId, qty, toCents(price) / 100]);
  return { id: r.insertId };
}));

router.post('/:id/buy', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const qty = Number(req.body?.quantity) || 1;
  if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Invalid quantity');

  const [[l]] = await conn.query(
    `SELECT * FROM listings WHERE id_listing = ? AND status = 'active' FOR UPDATE`, [req.params.id]);
  if (!l) throw new HttpError(404, 'This listing is no longer available');
  if (l.id_seller === uid) throw new HttpError(400, 'You cannot buy your own listing');
  if (l.quantity < qty) throw new HttpError(409, `Only ${l.quantity} left`);

  const total = toCents(l.unit_price) * qty;
  const [[buyer]] = await conn.query('SELECT balance FROM users WHERE id_user = ? FOR UPDATE', [uid]);
  if (total > toCents(buyer.balance)) throw new HttpError(402, 'Insufficient balance');

  const rate = (await isPremium(conn, l.id_seller)) ? FEE_RATE_PREMIUM : FEE_RATE;
  const fee = Math.round(total * rate);

  await conn.query('UPDATE users SET balance = balance - ? WHERE id_user = ?', [total / 100, uid]);
  await conn.query('UPDATE users SET balance = balance + ? WHERE id_user = ?', [(total - fee) / 100, l.id_seller]);
  await conn.query(
    `UPDATE listings SET quantity = quantity - ?,
            status = IF(quantity = 0, 'sold', status),
            closed_at = IF(quantity = 0, NOW(), closed_at)
     WHERE id_listing = ?`, [qty, l.id_listing]);
  await conn.query(
    'INSERT INTO market_sales (id_listing, id_buyer, id_pen, quantity, unit_price, fee) VALUES (?, ?, ?, ?, ?, ?)',
    [l.id_listing, uid, l.id_pen, qty, l.unit_price, fee / 100]);
  await addToCollection(conn, uid, l.id_pen, qty, 'market');

  return { paid: total / 100, newBalance: (toCents(buyer.balance) - total) / 100 };
}));

router.post('/:id/cancel', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const [[l]] = await conn.query(
    `SELECT * FROM listings WHERE id_listing = ? AND status = 'active' FOR UPDATE`, [req.params.id]);
  if (!l || l.id_seller !== uid) throw new HttpError(404, 'Listing not found');

  if (l.quantity > 0) await addToCollection(conn, uid, l.id_pen, l.quantity, 'purchase');
  await conn.query(
    `UPDATE listings SET status = 'cancelled', quantity = 0, closed_at = NOW() WHERE id_listing = ?`, [l.id_listing]);
  return { returned: l.quantity };
}));

module.exports = router;
