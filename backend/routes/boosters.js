// Boosters possédés : inventaire et ouverture avec tirage pondéré côté serveur.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

router.get('/inventory', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT b.id_booster AS id, b.name, b.theme, ub.quantity
       FROM user_boosters ub JOIN boosters b ON b.id_booster = ub.id_booster
       WHERE ub.id_user = ? AND ub.quantity > 0`, [req.session.userId]);
    res.json(rows);
  } catch (e) { next(e); }
});

function weightedPick(rates) {
  const SCALE = 1_000_000;
  const roll = crypto.randomInt(0, SCALE);
  let acc = 0;
  for (const r of rates) {
    acc += Math.round(Number(r.probability) * SCALE);
    if (roll < acc) return r.id_rarity;
  }
  return rates.at(-1).id_rarity;
}

router.post('/:id/open', requireAuth, async (req, res, next) => {
  const uid = req.session.userId;
  const boosterId = Number(req.params.id);
  if (!Number.isInteger(boosterId)) return res.status(400).json({ error: 'Invalid booster' });

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [[owned]] = await conn.query(
      'SELECT quantity FROM user_boosters WHERE id_user = ? AND id_booster = ? FOR UPDATE', [uid, boosterId]);
    if (!owned || owned.quantity < 1) {
      await conn.rollback();
      return res.status(409).json({ error: 'You do not own this booster' });
    }

    const [rates] = await conn.query(
      'SELECT id_rarity, probability FROM booster_drop_rates WHERE id_booster = ? ORDER BY id_rarity', [boosterId]);
    const rarityId = weightedPick(rates);

    const [pens] = await conn.query('SELECT id_pen FROM pens WHERE id_rarity = ? AND active = TRUE', [rarityId]);
    if (!pens.length) throw new Error(`No pen available for rarity ${rarityId}`);
    const penId = pens[crypto.randomInt(0, pens.length)].id_pen;

    await conn.query('UPDATE user_boosters SET quantity = quantity - 1 WHERE id_user = ? AND id_booster = ?', [uid, boosterId]);
    await conn.query('INSERT INTO booster_openings (id_user, id_booster, id_pen) VALUES (?, ?, ?)', [uid, boosterId, penId]);
    await conn.query(
      `INSERT INTO collection (id_user, id_pen, quantity, origin) VALUES (?, ?, 1, 'booster')
       ON DUPLICATE KEY UPDATE quantity = quantity + 1`, [uid, penId]);

    const [[pen]] = await conn.query(
      `SELECT p.id_pen AS id, p.name, p.description, p.model_3d AS model,
              r.label AS rarity, r.color AS rarityColor
       FROM pens p JOIN rarities r ON r.id_rarity = p.id_rarity WHERE p.id_pen = ?`, [penId]);

    await conn.commit();
    res.json(pen);
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
