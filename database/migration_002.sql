-- À lancer UNE fois sur ta base existante (garde tes comptes et tes stylos).
-- Si tu préfères repartir de zéro : relance simplement schema.sql à la place.
USE bic_universe;

-- 1. Porte-monnaie simulé : 50 € pour chaque client (existants compris)
ALTER TABLE users ADD COLUMN balance DECIMAL(10,2) NOT NULL DEFAULT 50.00 CHECK (balance >= 0) AFTER role;

-- 2. Boosters achetés mais pas encore ouverts
CREATE TABLE IF NOT EXISTS user_boosters (
  id_user    INT NOT NULL,
  id_booster INT NOT NULL,
  quantity   INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (id_user, id_booster),
  FOREIGN KEY (id_user)    REFERENCES users(id_user) ON DELETE CASCADE,
  FOREIGN KEY (id_booster) REFERENCES boosters(id_booster)
);

-- 3. Nouvelle forme des événements (enchère / vente)
DROP TABLE IF EXISTS event_boosters, event_pens, events;
CREATE TABLE events (
  id_event    INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  description TEXT,
  type        ENUM('auction','sale') NOT NULL,
  start_date  DATETIME NOT NULL,
  end_date    DATETIME NOT NULL,
  price       DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  reward      VARCHAR(150) NOT NULL,
  quantity    INT NOT NULL CHECK (quantity > 0),
  status      ENUM('draft','published') NOT NULL DEFAULT 'published',
  id_creator  INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date > start_date),
  FOREIGN KEY (id_creator) REFERENCES users(id_user),
  INDEX idx_events_active (status, start_date, end_date)
);
