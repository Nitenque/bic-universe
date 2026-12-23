// Logique des événements : récompenses, mises minimales, remboursements et clôture des enchères / tirages.
const crypto = require('crypto');
const db = require('../db');

const BID_INCREMENT = 1;
const toCents = v => Math.round(Number(v) * 100);

async function getRewards(conn, eventIds) {
  if (!eventIds.length) return {};
  const [rows] = await conn.query(
    `SELECT ri.id_event, ri.item_type AS type, ri.id_item AS id, ri.quantity,
            COALESCE(p.name, b.name) AS name, b.is_custom AS isCustom,
            r.label AS rarity, r.color AS rarityColor
     FROM event_reward_items ri
     LEFT JOIN pens p     ON ri.item_type = 'pen'     AND p.id_pen = ri.id_item
     LEFT JOIN rarities r ON r.id_rarity = p.id_rarity
     LEFT JOIN boosters b ON ri.item_type = 'booster' AND b.id_booster = ri.id_item
     WHERE ri.id_event IN (?)
     ORDER BY ri.item_type DESC`, [eventIds]);
  const map = {};
  for (const r of rows) {
    (map[r.id_event] ||= []).push({
      type: r.type, id: r.id, quantity: r.quantity, name: r.name,
      isCustom: !!r.isCustom, rarity: r.rarity, rarityColor: r.rarityColor,
    });
  }
  return map;
}

async function grantReward(conn, uid, eventId, times = 1) {
  const [items] = await conn.query(
    'SELECT item_type, id_item, quantity FROM event_reward_items WHERE id_event = ?', [eventId]);
  for (const it of items) {
    const q = it.quantity * times;
    if (it.item_type === 'pen') {
      await conn.query(
        `INSERT INTO collection (id_user, id_pen, quantity, origin) VALUES (?, ?, ?, 'event')
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, [uid, it.id_item, q]);
    } else {
      await conn.query(
        `INSERT INTO user_boosters (id_user, id_booster, quantity) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, [uid, it.id_item, q]);
    }
  }
}

function minBidFor(bids, quantity, startPrice, uid) {
  const others = bids.filter(b => b.id_user !== uid);
  let min = others.length >= quantity ? Number(others[quantity - 1].amount) + BID_INCREMENT : Number(startPrice);
  const mine = bids.find(b => b.id_user === uid);
  if (mine) min = Math.max(min, Number(mine.amount) + BID_INCREMENT);
  return Math.round(min * 100) / 100;
}

async function refundAll(conn, eventId) {
  const [bids] = await conn.query(
    `SELECT id_bid, id_user, amount FROM event_bids WHERE id_event = ? AND status = 'active'`, [eventId]);
  for (const b of bids) {
    await conn.query('UPDATE users SET balance = balance + ? WHERE id_user = ?', [b.amount, b.id_user]);
    await conn.query(`UPDATE event_bids SET status = 'refunded' WHERE id_bid = ?`, [b.id_bid]);
  }
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function settleEndedEvents() {
  const [due] = await db.query('SELECT id_event FROM events WHERE settled = FALSE AND end_date < NOW()');
  for (const { id_event } of due) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[ev]] = await conn.query(
        'SELECT id_event, type, quantity FROM events WHERE id_event = ? AND settled = FALSE FOR UPDATE', [id_event]);
      if (!ev) { await conn.rollback(); continue; }

      if (ev.type !== 'sale') {
        const [bids] = await conn.query(
          `SELECT id_bid, id_user, amount FROM event_bids
           WHERE id_event = ? AND status = 'active'
           ORDER BY amount DESC, updated_at ASC`, [id_event]);
        const winners = ev.type === 'auction'
          ? bids.slice(0, ev.quantity)
          : shuffle(bids).slice(0, ev.quantity);
        const winIds = new Set(winners.map(b => b.id_bid));

        for (const b of bids) {
          if (winIds.has(b.id_bid)) {
            await conn.query(`UPDATE event_bids SET status = 'won' WHERE id_bid = ?`, [b.id_bid]);
            await grantReward(conn, b.id_user, id_event, 1);
          } else {
            await conn.query(`UPDATE event_bids SET status = 'refunded' WHERE id_bid = ?`, [b.id_bid]);
            await conn.query('UPDATE users SET balance = balance + ? WHERE id_user = ?', [b.amount, b.id_user]);
          }
        }
      }
      await conn.query('UPDATE events SET settled = TRUE WHERE id_event = ?', [id_event]);
      await conn.commit();
      console.log(`✔ Event #${id_event} settled`);
    } catch (e) {
      await conn.rollback().catch(() => {});
      console.error(`Settlement of event #${id_event} failed:`, e.message);
    } finally {
      conn.release();
    }
  }
}

module.exports = { toCents, getRewards, grantReward, minBidFor, refundAll, settleEndedEvents };
