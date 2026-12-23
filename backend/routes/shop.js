// Boutique publique : stylos standards et boosters avec leurs probabilités.
const router = require('express').Router();
const db = require('../db');

router.get('/pens', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id_pen AS id, p.name, p.description, p.color, p.ornament,
              p.price, p.stock, p.model_3d AS model,
              r.label AS rarity, r.color AS rarityColor
       FROM pens p JOIN rarities r ON r.id_rarity = p.id_rarity
       WHERE p.active = TRUE AND p.is_standard = TRUE
       ORDER BY r.sort_order, p.price`);
    res.json(rows.map(p => ({ ...p, price: Number(p.price) })));
  } catch (e) { next(e); }
});

router.get('/boosters', async (req, res, next) => {
  try {
    const [boosters] = await db.query(
      `SELECT id_booster AS id, name, description, price, premium_price AS premiumPrice, theme
       FROM boosters WHERE active = TRUE AND is_custom = FALSE ORDER BY price`);
    const [rates] = await db.query(
      `SELECT d.id_booster, r.label, r.color, d.probability
       FROM booster_drop_rates d JOIN rarities r ON r.id_rarity = d.id_rarity
       ORDER BY r.sort_order`);
    res.json(boosters.map(b => ({
      ...b,
      price: Number(b.price),
      premiumPrice: Number(b.premiumPrice),
      dropRates: rates.filter(r => r.id_booster === b.id)
                      .map(r => ({ rarity: r.label, color: r.color, chance: Number(r.probability) })),
    })));
  } catch (e) { next(e); }
});

module.exports = router;
