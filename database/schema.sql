-- =============================================================
--  BIC Universe — schéma MySQL (MPD) + données de démo
--  Lancer :  mysql -u root -p < database/schema.sql
-- =============================================================
DROP DATABASE IF EXISTS bic_universe;
CREATE DATABASE bic_universe CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bic_universe;

-- ---------- Utilisateurs & abonnements ----------
CREATE TABLE users (
  id_user          INT AUTO_INCREMENT PRIMARY KEY,
  email            VARCHAR(255) NOT NULL UNIQUE,
  password_hash    VARCHAR(255) NOT NULL,          -- hash bcrypt, JAMAIS le mdp en clair
  first_name       VARCHAR(80),
  last_name        VARCHAR(80),
  role             ENUM('client','admin') NOT NULL DEFAULT 'client',
  balance          DECIMAL(10,2) NOT NULL DEFAULT 50.00 CHECK (balance >= 0), -- porte-monnaie simulé
  cashback_balance DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (cashback_balance >= 0),
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subscriptions (                       -- premium = abonnement actif
  id_subscription INT AUTO_INCREMENT PRIMARY KEY,
  id_user         INT NOT NULL,
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  status          ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  CHECK (end_date > start_date),
  FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
);

-- ---------- Catalogue ----------
CREATE TABLE rarities (
  id_rarity   INT AUTO_INCREMENT PRIMARY KEY,
  label       VARCHAR(40) NOT NULL UNIQUE,
  color       CHAR(7) NOT NULL,                     -- couleur du badge (#RRGGBB)
  sort_order  INT NOT NULL
);

CREATE TABLE pens (
  id_pen      INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  description TEXT,
  color       VARCHAR(40),
  ornament    VARCHAR(80),
  price       DECIMAL(8,2) NOT NULL CHECK (price >= 0),
  stock       INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  model_3d    VARCHAR(255) NOT NULL DEFAULT 'pen.glb',
  is_standard BOOLEAN NOT NULL DEFAULT TRUE,        -- TRUE = vendu en boutique, FALSE = boosters uniquement
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  id_rarity   INT NOT NULL,
  FOREIGN KEY (id_rarity) REFERENCES rarities(id_rarity)
);

CREATE TABLE boosters (
  id_booster    INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  description   TEXT,
  price         DECIMAL(8,2) NOT NULL CHECK (price >= 0),
  premium_price DECIMAL(8,2) NOT NULL CHECK (premium_price >= 0),
  theme         VARCHAR(20)  NOT NULL DEFAULT 'event',  -- couverture : starter | collector | legend | event
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  is_custom     BOOLEAN NOT NULL DEFAULT FALSE  -- booster créé pour un événement
);

CREATE TABLE booster_drop_rates (                  -- % de chance par rareté
  id_booster  INT NOT NULL,
  id_rarity   INT NOT NULL,
  probability DECIMAL(5,4) NOT NULL CHECK (probability > 0 AND probability <= 1),
  PRIMARY KEY (id_booster, id_rarity),
  FOREIGN KEY (id_booster) REFERENCES boosters(id_booster) ON DELETE CASCADE,
  FOREIGN KEY (id_rarity)  REFERENCES rarities(id_rarity)
);

-- ---------- Commandes ----------
CREATE TABLE orders (
  id_order         INT AUTO_INCREMENT PRIMARY KEY,
  id_user          INT NOT NULL,
  total            DECIMAL(10,2) NOT NULL,
  cashback_earned  DECIMAL(10,2) NOT NULL DEFAULT 0,
  cashback_used    DECIMAL(10,2) NOT NULL DEFAULT 0,
  status           ENUM('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_user) REFERENCES users(id_user)
);

CREATE TABLE order_pens (
  id_order   INT NOT NULL,
  id_pen     INT NOT NULL,
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(8,2) NOT NULL,                 -- prix figé au moment de l'achat
  PRIMARY KEY (id_order, id_pen),
  FOREIGN KEY (id_order) REFERENCES orders(id_order) ON DELETE CASCADE,
  FOREIGN KEY (id_pen)   REFERENCES pens(id_pen)
);

CREATE TABLE order_boosters (
  id_order   INT NOT NULL,
  id_booster INT NOT NULL,
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (id_order, id_booster),
  FOREIGN KEY (id_order)   REFERENCES orders(id_order) ON DELETE CASCADE,
  FOREIGN KEY (id_booster) REFERENCES boosters(id_booster)
);

-- ---------- Collection & ouvertures ----------
CREATE TABLE collection (
  id_user     INT NOT NULL,
  id_pen      INT NOT NULL,
  quantity    INT NOT NULL DEFAULT 1,
  origin      ENUM('purchase','booster','event','market') NOT NULL,
  obtained_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_user, id_pen),
  FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE,
  FOREIGN KEY (id_pen)  REFERENCES pens(id_pen)
);

CREATE TABLE user_boosters (                      -- boosters achetés mais pas encore ouverts
  id_user    INT NOT NULL,
  id_booster INT NOT NULL,
  quantity   INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (id_user, id_booster),
  FOREIGN KEY (id_user)    REFERENCES users(id_user) ON DELETE CASCADE,
  FOREIGN KEY (id_booster) REFERENCES boosters(id_booster)
);

CREATE TABLE booster_openings (
  id_opening INT AUTO_INCREMENT PRIMARY KEY,
  id_user    INT NOT NULL,
  id_booster INT NOT NULL,
  id_pen     INT NOT NULL,
  opened_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_user)    REFERENCES users(id_user),
  FOREIGN KEY (id_booster) REFERENCES boosters(id_booster),
  FOREIGN KEY (id_pen)     REFERENCES pens(id_pen)
);

-- ---------- Événements (admin) ----------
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

-- ---------- Marketplace ----------
CREATE TABLE listings (
  id_listing INT AUTO_INCREMENT PRIMARY KEY,
  id_seller  INT NOT NULL,
  id_pen     INT NOT NULL,
  quantity   INT NOT NULL CHECK (quantity >= 0),          -- exemplaires encore en vente
  unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price > 0),
  status     ENUM('active','sold','cancelled') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at  DATETIME NULL,
  FOREIGN KEY (id_seller) REFERENCES users(id_user) ON DELETE CASCADE,
  FOREIGN KEY (id_pen)    REFERENCES pens(id_pen),
  INDEX idx_listings_active (status, id_pen)
);

CREATE TABLE market_sales (
  id_sale    INT AUTO_INCREMENT PRIMARY KEY,
  id_listing INT NOT NULL,
  id_buyer   INT NOT NULL,
  id_pen     INT NOT NULL,
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10,2) NOT NULL,
  fee        DECIMAL(10,2) NOT NULL,                       -- commission prélevée par le site
  sold_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_listing) REFERENCES listings(id_listing) ON DELETE CASCADE,
  FOREIGN KEY (id_buyer)   REFERENCES users(id_user)       ON DELETE CASCADE,
  FOREIGN KEY (id_pen)     REFERENCES pens(id_pen),
  INDEX idx_sales_pen (id_pen, sold_at)
);

-- =============================================================
--  Données de démo
-- =============================================================
INSERT INTO rarities (label, color, sort_order) VALUES
  ('Common',    '#B9A3B5', 1),
  ('Rare',      '#FF7A3D', 2),
  ('Epic',      '#FF4FA0', 3),
  ('Legendary', '#FFC94A', 4);

INSERT INTO pens (name, description, color, ornament, price, stock, is_standard, id_rarity, model_3d) VALUES
  ('Cristal Classic Blue',  'The timeless original. Smooth, reliable, iconic.',  'Blue',  NULL,            1.50, 500, TRUE,  1, 'pen-cristal-blue.glb'),
  ('Cristal Classic Black', 'Same legend, darker ink.',                          'Black', NULL,            1.50, 500, TRUE,  1, 'pen-cristal-black.glb'),
  ('Cristal Classic Red',   'For corrections and bold statements.',              'Red',   NULL,            1.50, 400, TRUE,  1, 'pen-cristal-red.glb'),
  ('4-Colour Original',     'Four inks, one click away.',                        'Multi', NULL,            3.90, 250, TRUE,  1, 'pen.glb'),
  ('Frost Edition',         'Translucent ice-blue barrel.',                      'Ice',   'Frosted barrel',8.90, 80,  TRUE,  2, 'pen-frost.glb'),
  ('Midnight Gold',         'Matte black with a gold clip.',                     'Black', 'Gold clip',    14.90, 40,  TRUE,  3, 'pen-midnight-gold.glb'),
  -- exclusivités boosters
  ('Aurora Holo',           'Holographic finish that shifts with the light.',    'Holo',  'Holographic',   0.00, 0,   FALSE, 3, 'pen-aurora-holo.glb'),
  ('Golden Relic',          'Solid gold-plated. Almost impossible to find.',     'Gold',  'Engraved',      0.00, 0,   FALSE, 4, 'pen-golden-relic.glb');

INSERT INTO boosters (name, description, price, premium_price, theme) VALUES
  ('Starter Pack', '1 random pen. A great way to start your collection.', 4.99,  3.99,  'starter'),
  ('Collector Pack','1 random pen with boosted rare odds.',               9.99,  7.99,  'collector'),
  ('Legend Pack',  '1 random pen. Epic guaranteed, Legendary possible.',  19.99, 15.99, 'legend');

-- Taux de drop : id_booster (1 Starter, 2 Collector, 3 Legend), id_rarity (1 Common, 2 Rare, 3 Epic, 4 Legendary),
-- probability entre 0 et 1 (0.25 = 25 %). Pour chaque booster, le total doit faire 1.
-- Une rareté absente d'un booster ne peut pas sortir de ce booster.
INSERT INTO booster_drop_rates (id_booster, id_rarity, probability) VALUES
  (1,1,0.7000),(1,2,0.2500),(1,3,0.0450),(1,4,0.0050),
  (2,1,0.4000),(2,2,0.4500),(2,3,0.1300),(2,4,0.0200),
  (3,3,0.9000),(3,4,0.1000);
