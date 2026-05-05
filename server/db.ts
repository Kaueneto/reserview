import Database from 'better-sqlite3';

const db = new Database('reservas.db');

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('APARTAMENTO', 'LOTEAMENTO')),
    reservation_duration_minutes INTEGER NOT NULL DEFAULT 120,
    custom_fields TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS units (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    identifier TEXT NOT NULL,
    quadra TEXT,
    lote TEXT,
    area REAL,
    valor_total REAL,
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold', 'blocked')),
    custom_data TEXT NOT NULL DEFAULT '{}',
    reserved_by TEXT,
    expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    unit_identifier TEXT NOT NULL,
    client_name TEXT NOT NULL,
    broker_name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'cancelled', 'sold')),
    expires_at TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reservation_logs (
    id TEXT PRIMARY KEY,
    reservation_id TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    unit_identifier TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('created', 'cancelled', 'renewed', 'sold', 'expired', 'edited')),
    details TEXT NOT NULL,
    actor_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_units_campaign_id ON units(campaign_id);
  CREATE INDEX IF NOT EXISTS idx_units_status ON units(status);
  CREATE INDEX IF NOT EXISTS idx_reservations_campaign_id ON reservations(campaign_id);
  CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
  CREATE INDEX IF NOT EXISTS idx_logs_campaign_id ON reservation_logs(campaign_id);
  CREATE INDEX IF NOT EXISTS idx_logs_reservation_id ON reservation_logs(reservation_id);
  CREATE unique INDEX IF NOT EXISTS idx_units_campaign_identifier_unique
  ON units(campaign_id, identifier);

  CREATE UNIQUE INDEX IF NOT EXISTS idx_units_campaign_quadra_lote_unique
  ON units(campaign_id, quadra, lote)
  WHERE quadra IS NOT NULL AND lote IS NOT NULL;


`);

export default db;