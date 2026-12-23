// Panel admin : prix des stylos et boosters, création et suppression d'événements.
const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getRewards, refundAll } = require('../lib/events');

router.use(requireAuth, requireRole('admin'));

router.get('/rarities', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT id_rarity AS id, label, color FROM rarities ORDER BY sort_order');
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/pens', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id_pen AS id, p.name, p.price, p.stock, p.is_standard AS isStandard, p.active,
              r.label AS rarity, r.color AS rarityColor
       FROM pens p JOIN rarities r ON r.id_rarity = p.id_rarity
       ORDER BY r.sort_order, p.name`);
    res.json(rows.map(p => ({ ...p, price: Number(p.price), isStandard: !!p.isStandard, active: !!p.active })));
  } catch (e) { next(e); }
});

router.patch('/pens/:id', async (req, res, next) => {
  try {
    const { price, stock } = req.body || {};
    await db.query('UPDATE pens SET price = ?, stock = ? WHERE id_pen = ?', [price, stock, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/boosters', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT id_booster AS id, name, price, premium_price AS premiumPrice, active
       FROM boosters WHERE is_custom = FALSE ORDER BY price`);
    res.json(rows.map(b => ({ ...b, price: Number(b.price), premiumPrice: Number(b.premiumPrice), active: !!b.active })));
  } catch (e) { next(e); }
});

router.patch('/boosters/:id', async (req, res, next) => {
  try {
    const { price, premiumPrice } = req.body || {};
    await db.query('UPDATE boosters SET price = ?, premium_price = ? WHERE id_booster = ?',
      [price, premiumPrice, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/events', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT e.id_event AS id, e.title, e.description, e.type, e.start_date AS startDate, e.end_date AS endDate,
              e.price, e.quantity, e.remaining, e.status, e.settled,
              (SELECT COUNT(*) FROM event_bids b WHERE b.id_event = e.id_event) AS participants,
              (SELECT MAX(amount) FROM event_bids b WHERE b.id_event = e.id_event) AS topBid
       FROM events e ORDER BY e.start_date DESC`);
    const rewards = await getRewards(db, rows.map(r => r.id));
    res.json(rows.map(e => ({
      ...e, price: Number(e.price), settled: !!e.settled,
      topBid: e.topBid != null ? Number(e.topBid) : null,
      rewards: rewards[e.id] || [],
    })));
  } catch (e) { next(e); }
});

router.post('/events', async (req, res, next) => {
  const b = req.body || {};
  if (!b.title || !['sale', 'auction', 'raffle'].includes(b.type) || !b.startDate || !b.endDate || !b.quantity) {
    return res.status(400).json({ error: 'Missing fields' });
  }
  if (new Date(b.endDate) <= new Date(b.startDate)) {
    return res.status(400).json({ error: 'End date must be after start date' });
  }
  const rewards = (b.rewards || []).filter(r => r.id && r.quantity > 0);
  const custom = b.customBooster;
  if (!rewards.length && !custom) return res.status(400).json({ error: 'Add at least one reward' });
  if (custom) {
    const sum = (custom.rates || []).reduce((s, r) => s + Number(r.percent || 0), 0);
    if (!custom.name) return res.status(400).json({ error: 'Custom booster needs a name' });
    if (Math.abs(sum - 100) > 0.01) return res.status(400).json({ error: `Custom booster odds must total 100% (now ${sum}%)` });
  }

  const toSql = d => String(d).replace('T', ' ');
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    if (custom) {
      const [r] = await conn.query(
        `INSERT INTO boosters (name, description, price, premium_price, is_custom) VALUES (?, ?, 0, 0, TRUE)`,
        [custom.name, custom.description || null]);
      for (const rate of custom.rates.filter(x => Number(x.percent) > 0)) {
        await conn.query('INSERT INTO booster_drop_rates (id_booster, id_rarity, probability) VALUES (?, ?, ?)',
          [r.insertId, rate.rarityId, Number(rate.percent) / 100]);
      }
      rewards.push({ type: 'booster', id: r.insertId, quantity: Number(custom.quantity) || 1 });
    }

    const [ev] = await conn.query(
      `INSERT INTO events (title, description, type, start_date, end_date, price, quantity, remaining, id_creator)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.title, b.description || null, b.type, toSql(b.startDate), toSql(b.endDate),
       b.price || 0, b.quantity, b.quantity, req.session.userId]);

    for (const r of rewards) {
      await conn.query(
        `INSERT INTO event_reward_items (id_event, item_type, id_item, quantity) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
        [ev.insertId, r.type, r.id, r.quantity]);
    }

    await conn.commit();
    res.status(201).json({ id: ev.insertId });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

router.delete('/events/:id', async (req, res, next) => {
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();
    await refundAll(conn, req.params.id);
    await conn.query('DELETE FROM events WHERE id_event = ?', [req.params.id]);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
