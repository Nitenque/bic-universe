-- =============================================================
--  Migration 003 : nouvelle palette des raretés + événements v2
--  (vente / enchère / tirage au sort + récompenses personnalisables)
--  À lancer UNE fois. ⚠️ Supprime les événements de test existants.
-- =============================================================
USE bic_universe;

-- 1. Couleurs des raretés (palette dorée / rose / orange)
UPDATE rarities SET color = '#B9A3B5' WHERE label = 'Common';
UPDATE rarities SET color = '#FF7A3D' WHERE label = 'Rare';
UPDATE rarities SET color = '#FF4FA0' WHERE label = 'Epic';
UPDATE rarities SET color = '#FFC94A' WHERE label = 'Legendary';

-- 2. Un stylo peut maintenant venir d'un événement
ALTER TABLE collection MODIFY origin ENUM('purchase','booster','event') NOT NULL;

-- 3. Boosters custom (créés pour un événement, jamais vendus en boutique)
ALTER TABLE boosters ADD COLUMN is_custom BOOLEAN NOT NULL DEFAULT FALSE;

-- 4. Événements v2
DROP TABLE IF EXISTS event_purchases, event_bids, event_reward_items, events;

CREATE TABLE events (
  id_event    INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  description TEXT,
  type        ENUM('sale','auction','raffle') NOT NULL,
  start_date  DATETIME NOT NULL,
  end_date    DATETIME NOT NULL,
  price       DECIMAL(10,2) NOT NULL CHECK (price >= 0), -- vente: prix unitaire | enchère: mise de départ | tirage: prix du ticket
  quantity    INT NOT NULL CHECK (quantity > 0),         -- vente: stock | enchère & tirage: nombre de gagnants
  remaining   INT NOT NULL,                              -- vente: stock restant
  status      ENUM('draft','published') NOT NULL DEFAULT 'published',
  settled     BOOLEAN NOT NULL DEFAULT FALSE,            -- clôturé (gagnants désignés, perdants remboursés)
  id_creator  INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date > start_date),
  FOREIGN KEY (id_creator) REFERENCES users(id_user),
  INDEX idx_events_active (status, start_date, end_date)
);

-- Contenu de la récompense : X stylos et/ou Y boosters (dont boosters custom)
CREATE TABLE event_reward_items (
  id_event  INT NOT NULL,
  item_type ENUM('pen','booster') NOT NULL,
  id_item   INT NOT NULL,                 -- id_pen ou id_booster selon item_type
  quantity  INT NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (id_event, item_type, id_item),
  FOREIGN KEY (id_event) REFERENCES events(id_event) ON DELETE CASCADE
);

-- Mises (enchère) et participations (tirage) : l'argent est bloqué jusqu'à la fin
CREATE TABLE event_bids (
  id_bid     INT AUTO_INCREMENT PRIMARY KEY,
  id_event   INT NOT NULL,
  id_user    INT NOT NULL,
  amount     DECIMAL(10,2) NOT NULL,
  status     ENUM('active','won','refunded') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (id_event, id_user),             -- une mise (relevable) par client et par événement
  FOREIGN KEY (id_event) REFERENCES events(id_event) ON DELETE CASCADE,
  FOREIGN KEY (id_user)  REFERENCES users(id_user)  ON DELETE CASCADE
);

-- Achats lors d'une vente spéciale
CREATE TABLE event_purchases (
  id_purchase INT AUTO_INCREMENT PRIMARY KEY,
  id_event    INT NOT NULL,
  id_user     INT NOT NULL,
  quantity    INT NOT NULL CHECK (quantity > 0),
  unit_price  DECIMAL(10,2) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_event) REFERENCES events(id_event) ON DELETE CASCADE,
  FOREIGN KEY (id_user)  REFERENCES users(id_user)  ON DELETE CASCADE
);
