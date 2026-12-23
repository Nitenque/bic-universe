// Collection : catalogue complet des stylos et stylos possédés par l'utilisateur connecté.
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

router.get('/all', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id_pen AS id, p.name, p.description, p.color, p.ornament, p.model_3d AS model,
              p.is_standard AS isStandard, r.label AS rarity, r.color AS rarityColor
       FROM pens p JOIN rarities r ON r.id_rarity = p.id_rarity
       WHERE p.active = TRUE
       ORDER BY r.sort_order, p.name`);
    res.json(rows.map(p => ({ ...p, isStandard: !!p.isStandard })));
  } catch (e) { next(e); }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.query(
      'SELECT id_pen AS id, quantity FROM collection WHERE id_user = ?', [req.session.userId]);
    res.json(rows);
  } catch (e) { next(e); }
});

module.exports = router;
