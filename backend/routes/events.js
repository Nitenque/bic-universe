// Événements côté client : liste, achat (vente), enchère, tirage au sort et participations.
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { toCents, getRewards, grantReward, minBidFor, settleEndedEvents } = require('../lib/events');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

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

async function lockLiveEvent(conn, id, type) {
  const [[ev]] = await conn.query(
    `SELECT * FROM events WHERE id_event = ? AND status = 'published'
     AND NOW() BETWEEN start_date AND end_date FOR UPDATE`, [id]);
  if (!ev || ev.type !== type) throw new HttpError(400, 'This event is not available');
  return ev;
}

async function lockBalance(conn, uid) {
  const [[u]] = await conn.query('SELECT balance FROM users WHERE id_user = ? FOR UPDATE', [uid]);
  return toCents(u.balance);
}

router.get('/active', async (req, res, next) => {
  try {
    await settleEndedEvents();
    const uid = req.session.userId || null;
    const [events] = await db.query(
      `SELECT id_event AS id, title, description, type, start_date AS startDate, end_date AS endDate,
              price, quantity, remaining
       FROM events WHERE status = 'published' AND NOW() BETWEEN start_date AND end_date
       ORDER BY end_date`);
    if (!events.length) return res.json([]);

    const ids = events.map(e => e.id);
    const rewards = await getRewards(db, ids);
    const [bids] = await db.query(
      `SELECT id_event, id_user, amount FROM event_bids
       WHERE id_event IN (?) AND status = 'active' ORDER BY amount DESC, updated_at ASC`, [ids]);

    res.json(events.map(e => {
      const evBids = bids.filter(b => b.id_event === e.id);
      const mine = uid ? evBids.find(b => b.id_user === uid) : null;
      const out = {
        ...e, price: Number(e.price), rewards: rewards[e.id] || [],
        participants: evBids.length,
        myBid: mine ? Number(mine.amount) : null,
      };
      if (e.type === 'auction') {
        out.topBid = evBids.length ? Number(evBids[0].amount) : null;
        out.minBid = minBidFor(evBids, e.quantity, e.price, uid);
        out.winning = mine ? evBids.indexOf(mine) < e.quantity : false;
      }
      return out;
    }));
  } catch (e) { next(e); }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    await settleEndedEvents();
    const [rows] = await db.query(
      `SELECT e.id_event AS id, e.title, e.type, e.end_date AS endDate, b.amount, b.status
       FROM event_bids b JOIN events e ON e.id_event = b.id_event
       WHERE b.id_user = ? ORDER BY e.end_date DESC LIMIT 20`, [req.session.userId]);
    res.json(rows.map(r => ({ ...r, amount: Number(r.amount) })));
  } catch (e) { next(e); }
});

router.post('/:id/buy', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const qty = Number(req.body?.qty) || 1;
  const ev = await lockLiveEvent(conn, req.params.id, 'sale');
  if (ev.remaining < qty) throw new HttpError(409, ev.remaining ? `Only ${ev.remaining} left` : 'Sold out');

  const cost = toCents(ev.price) * qty;
  const balance = await lockBalance(conn, uid);
  if (cost > balance) throw new HttpError(402, 'Insufficient balance');

  await conn.query('UPDATE users SET balance = balance - ? WHERE id_user = ?', [cost / 100, uid]);
  await conn.query('UPDATE events SET remaining = remaining - ? WHERE id_event = ?', [qty, ev.id_event]);
  await conn.query('INSERT INTO event_purchases (id_event, id_user, quantity, unit_price) VALUES (?, ?, ?, ?)',
    [ev.id_event, uid, qty, ev.price]);
  await grantReward(conn, uid, ev.id_event, qty);
  return { paid: cost / 100, newBalance: (balance - cost) / 100 };
}));

router.post('/:id/bid', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const ev = await lockLiveEvent(conn, req.params.id, 'auction');
  const [bids] = await conn.query(
    `SELECT id_user, amount FROM event_bids WHERE id_event = ? AND status = 'active'
     ORDER BY amount DESC, updated_at ASC`, [ev.id_event]);

  const min = minBidFor(bids, ev.quantity, ev.price, uid);
  const amount = toCents(req.body?.amount);
  if (!(amount >= toCents(min))) throw new HttpError(400, `Minimum bid is ${min.toFixed(2)} €`);

  const mine = bids.find(b => b.id_user === uid);
  const diff = amount - (mine ? toCents(mine.amount) : 0);
  const balance = await lockBalance(conn, uid);
  if (diff > balance) throw new HttpError(402, 'Insufficient balance');

  await conn.query('UPDATE users SET balance = balance - ? WHERE id_user = ?', [diff / 100, uid]);
  await conn.query(
    `INSERT INTO event_bids (id_event, id_user, amount) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE amount = VALUES(amount)`, [ev.id_event, uid, amount / 100]);
  return { bid: amount / 100, held: diff / 100, newBalance: (balance - diff) / 100 };
}));

router.post('/:id/enter', requireAuth, (req, res, next) => inTransaction(res, next, async conn => {
  const uid = req.session.userId;
  const ev = await lockLiveEvent(conn, req.params.id, 'raffle');
  const [[already]] = await conn.query('SELECT 1 AS x FROM event_bids WHERE id_event = ? AND id_user = ?', [ev.id_event, uid]);
  if (already) throw new HttpError(409, 'You are already in this draw');

  const cost = toCents(ev.price);
  const balance = await lockBalance(conn, uid);
  if (cost > balance) throw new HttpError(402, 'Insufficient balance');

  await conn.query('UPDATE users SET balance = balance - ? WHERE id_user = ?', [cost / 100, uid]);
  await conn.query('INSERT INTO event_bids (id_event, id_user, amount) VALUES (?, ?, ?)', [ev.id_event, uid, ev.price]);
  return { held: cost / 100, newBalance: (balance - cost) / 100 };
}));

module.exports = router;
