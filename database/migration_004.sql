-- =============================================================
--  Migration 004 : marketplace de revente entre clients
--  À lancer UNE fois.
-- =============================================================
USE bic_universe;

ALTER TABLE collection MODIFY origin ENUM('purchase','booster','event','market') NOT NULL;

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
