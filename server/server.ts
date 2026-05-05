import express from 'express';
import cors from 'cors';
import db from './db.js';
import multer from 'multer';
import XLSX from 'xlsx';
import { randomUUID } from 'crypto';


const app = express();
app.use(cors());
app.use(express.json());

const port = 3001;


const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const ok =
      file.originalname.endsWith('.xlsx') ||
      file.originalname.endsWith('.xls') ||
      file.originalname.endsWith('.csv');

    if (!ok) {
      return cb(new Error('Apenas arquivos Excel ou CSV são permitidos'));
    }

    cb(null, true);
  },
});


type CampaignType = 'APARTAMENTO' | 'LOTEAMENTO';

type ManualUnit = {
  identifier: string;
  quadra?: string;
  lote?: string;
  area?: number | null;
  valor_total?: number | null;
  custom_data?: Record<string, any>;
};

function parseNumber(value: any): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function parseSpreadsheet(fileBuffer: Buffer, type: CampaignType) {
  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];

  const worksheet = workbook.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });

  return rows
    .map((row) => {
      if (type === 'APARTAMENTO') {
        const identifier = String(row.identificador ?? row.identifier ?? '').trim();
        if (!identifier) return null;

        return {
          identifier,
          area: parseNumber(row.area),
          valor_total: parseNumber(row.valor_total),
        };
      }

      const quadra = String(row.quadra ?? '').trim();
      const lote = String(row.lote ?? '').trim();
      if (!quadra || !lote) return null;

      return {
        identifier: `${quadra}-L${String(lote).padStart(2, '0')}`,
        quadra,
        lote,
        area: parseNumber(row.area),
        valor_total: parseNumber(row.valor_total),
      };
    })
    .filter(Boolean) as ManualUnit[];
}



function expireDueReservations() {
  const now = new Date().toISOString();

  const expiredRows = db.prepare(`
    SELECT id, campaign_id, unit_id, unit_identifier, client_name, broker_name
    FROM reservations
    WHERE status = 'active' AND expires_at <= ?
  `).all(now) as Array<{
    id: string;
    campaign_id: string;
    unit_id: string;
    unit_identifier: string;
    client_name: string;
    broker_name: string;
  }>;

  if (expiredRows.length === 0) return;

  const updateReservation = db.prepare(`
    UPDATE reservations
    SET status = 'expired', updated_at = ?
    WHERE id = ?
  `);

  const updateUnit = db.prepare(`
    UPDATE units
    SET status = 'available', reserved_by = NULL, expires_at = NULL
    WHERE id = ?
  `);

  const tx = db.transaction(() => {
    for (const r of expiredRows) {
      updateReservation.run(now, r.id);
      updateUnit.run(r.unit_id);
      insertLog(
        r.id,
        r.campaign_id,
        r.unit_identifier,
        'expired',
        `Reserva expirada automaticamente para ${r.client_name}`,
        r.broker_name
      );
    }
  });

  tx();
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim();
}

function parseMoney(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const normalized = String(value).trim().replace(/\./g, '').replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}


function findDuplicateUnit(params: {
  campaignId: string;
  identifier?: string;
  quadra?: string | null;
  lote?: string | null;
  currentUnitId?: string;
  type: CampaignType;
}) {
  if (params.type === 'APARTAMENTO') {
    return db.prepare(`
      SELECT id, identifier
      FROM units
      WHERE campaign_id = ?
        AND lower(trim(identifier)) = lower(trim(?))
        AND (? IS NULL OR id <> ?)
      LIMIT 1
    `).get(params.campaignId, params.identifier, params.currentUnitId ?? null, params.currentUnitId ?? null);
  }

  return db.prepare(`
    SELECT id, quadra, lote
    FROM units
    WHERE campaign_id = ?
      AND lower(trim(coalesce(quadra, ''))) = lower(trim(coalesce(?, '')))
      AND lower(trim(coalesce(lote, ''))) = lower(trim(coalesce(?, '')))
      AND (? IS NULL OR id <> ?)
    LIMIT 1
  `).get(params.campaignId, params.quadra ?? '', params.lote ?? '', params.currentUnitId ?? null, params.currentUnitId ?? null);
}


function seed() {
  const count = db.prepare('SELECT COUNT(*) as count FROM campaigns').get() as { count: number };
  if (count.count > 0) return;

  const campaignId = randomUUID();

  db.prepare(`
    INSERT INTO campaigns (id, name, type, reservation_duration_minutes, custom_fields, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    campaignId,
    'Residencial Bela Vista',
    'APARTAMENTO',
    120,
    '[]',
    new Date().toISOString()
  );

  const unitStmt = db.prepare(`
    INSERT INTO units (id, campaign_id, identifier, quadra, lote, area, status, custom_data, reserved_by, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 1; i <= 24; i++) {
    unitStmt.run(
      randomUUID(),
      campaignId,
      `A${String(i).padStart(2, '0')}`,
      null,
      null,
      60 + (i % 5) * 5,
      'available',
      '{}',
      null,
      null,
      new Date().toISOString()
    );
  }
}

function insertLog(reservationId: string, campaignId: string, unitIdentifier: string, action: string, details: string, actorName?: string) {
  db.prepare(`
    INSERT INTO reservation_logs (id, reservation_id, campaign_id, unit_identifier, action, details, actor_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomUUID(),
    reservationId,
    campaignId,
    unitIdentifier,
    action,
    details,
    actorName ?? null,
    new Date().toISOString()
  );
}

seed();

app.get('/health', (_, res) => {
  res.json({ ok: true, db: 'reservas.db' });
});

app.get('/campaigns', (_, res) => {
  const rows = db.prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all();
  res.json(rows.map((c: any) => ({
    ...c,
    reservation_duration_minutes: Number(c.reservation_duration_minutes),
    custom_fields: JSON.parse(c.custom_fields ?? '[]')
  })));
});

type IncomingUnit = {
  identifier: string;
  quadra?: string;
  lote?: string;
  area?: number;
  custom_data?: Record<string, any>;
};

app.post('/campaigns', upload.single('file'), (req, res) => {
  try {
    const {
      name,
      type,
      reservation_duration_minutes,
      manualUnits,
    } = req.body as {
      name: string;
      type: CampaignType;
      reservation_duration_minutes: string;
      manualUnits?: string;
    };

    if (!name || !type || !reservation_duration_minutes) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
    }

    const campaignId = randomUUID();

    const manualParsed: ManualUnit[] = manualUnits ? JSON.parse(manualUnits) : [];
    const spreadsheetParsed: ManualUnit[] = req.file ? parseSpreadsheet(req.file.buffer, type) : [];

    const finalUnits = [...manualParsed, ...spreadsheetParsed];

    const insertCampaign = db.prepare(`
      INSERT INTO campaigns (id, name, type, reservation_duration_minutes, custom_fields, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertCampaign.run(
      campaignId,
      name,
      type,
      Number(reservation_duration_minutes),
      '[]',
      new Date().toISOString()
    );

    const insertUnit = db.prepare(`
      INSERT INTO units (
        id,
        campaign_id,
        identifier,
        quadra,
        lote,
        area,
        valor_total,
        status,
        custom_data,
        reserved_by,
        expires_at,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const tx = db.transaction((units: ManualUnit[]) => {
      for (const u of units) {
        insertUnit.run(
          randomUUID(),
          campaignId,
          u.identifier,
          u.quadra ?? null,
          u.lote ?? null,
          u.area ?? null,
          u.valor_total ?? null,
          'available',
          JSON.stringify(u.custom_data ?? {}),
          null,
          null,
          new Date().toISOString()
        );
      }
    });

    tx(finalUnits);

    return res.json({ ok: true, id: campaignId });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao criar campanha' });
  }
});

app.get('/campaigns/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id) as any;
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  res.json({
    ...c,
    reservation_duration_minutes: Number(c.reservation_duration_minutes),
    custom_fields: JSON.parse(c.custom_fields ?? '[]')
  });
});

app.get('/campaigns/:id/units', (req, res) => {
  expireDueReservations();

  const units = db
    .prepare('SELECT * FROM units WHERE campaign_id = ? ORDER BY identifier')
    .all(req.params.id) as any[];

  const reservations = db
    .prepare(`
      SELECT unit_id, broker_name, client_name, status, expires_at
      FROM reservations
      WHERE campaign_id = ? AND status = 'active'
    `)
    .all(req.params.id) as any[];

  const reservationByUnit = new Map(
    reservations.map((r) => [r.unit_id, r])
  );

  res.json(
    units.map((u: any) => {
      const r = reservationByUnit.get(u.id);
      return {
        ...u,
        area: u.area == null ? null : Number(u.area),
        custom_data: JSON.parse(u.custom_data ?? '{}'),
        broker_name: r?.broker_name ?? null,
      };
    })
  );
});

app.get('/campaigns/:id/reservations', (req, res) => {
  expireDueReservations();

  const rows = db.prepare('SELECT * FROM reservations WHERE campaign_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json(rows);
});



app.get('/campaigns/:id/logs', (req, res) => {
  const rows = db.prepare('SELECT * FROM reservation_logs WHERE campaign_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json(rows);
});

app.post('/reservations', (req, res) => {
  const { campaign_id, unit_id, unit_identifier, client_name, broker_name, duration_minutes } = req.body;

  const unit = db.prepare('SELECT * FROM units WHERE id = ?').get(unit_id) as any;
  if (!unit) return res.status(404).json({ error: 'Unit not found' });

  if (unit.status === 'sold') {
    return res.status(409).json({ error: 'Unit already sold' });
  }

  if (unit.status === 'reserved') {
    return res.status(409).json({ error: 'Unit already reserved' });
  }

  if (unit.status !== 'available') {
    return res.status(400).json({ error: 'Unit not available' });
  }

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + Number(duration_minutes) * 60 * 1000).toISOString();

  const existing = db.prepare(`
    SELECT * FROM reservations
    WHERE unit_id = ?
    ORDER BY created_at DESC
    LIMIT 1
  `).get(unit_id) as any;

  let reservationId: string;

  if (existing) {
    reservationId = existing.id;

    db.prepare(`
      UPDATE reservations
      SET campaign_id = ?,
          unit_identifier = ?,
          client_name = ?,
          broker_name = ?,
          status = 'active',
          expires_at = ?,
          duration_minutes = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      campaign_id,
      unit_identifier,
      client_name,
      broker_name,
      expiresAt,
      Number(duration_minutes),
      now,
      reservationId
    );

    insertLog(
      reservationId,
      campaign_id,
      unit_identifier,
      'renewed',
      `Reserva reativada para ${client_name}`,
      broker_name
    );
  } else {
    reservationId = randomUUID();

    db.prepare(`
      INSERT INTO reservations (id, campaign_id, unit_id, unit_identifier, client_name, broker_name, status, expires_at, duration_minutes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reservationId,
      campaign_id,
      unit_id,
      unit_identifier,
      client_name,
      broker_name,
      'active',
      expiresAt,
      Number(duration_minutes),
      now,
      now
    );

    insertLog(
      reservationId,
      campaign_id,
      unit_identifier,
      'created',
      `Reserva criada para cliente ${client_name}`,
      broker_name
    );
  }

  db.prepare(`
    UPDATE units
    SET status = 'reserved', reserved_by = ?, expires_at = ?
    WHERE id = ?
  `).run(client_name, expiresAt, unit_id);

  res.json({ ok: true, id: reservationId, expires_at: expiresAt });
});



app.patch('/reservations/:id/renew', (req, res) => {
  const { duration_minutes, client_name, broker_name } = req.body;

  const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id) as any;
  if (!r) return res.status(404).json({ error: 'Reservation not found' });
  if (r.status !== 'active' && r.status !== 'expired') {
    return res.status(400).json({ error: 'Reservation is not active' });
  }

  const newDuration = Number(duration_minutes ?? r.duration_minutes);
  const expiresAt = new Date(Date.now() + newDuration * 60 * 1000).toISOString();
  const nextClientName = (client_name ?? r.client_name)?.trim?.() || r.client_name;
  const nextBrokerName = (broker_name ?? r.broker_name)?.trim?.() || r.broker_name;

  const updateReservationSql =
    r.status === 'expired'
      ? `UPDATE reservations
         SET expires_at = ?, duration_minutes = ?, client_name = ?, broker_name = ?, updated_at = ?, status = 'active'
         WHERE id = ?`
      : `UPDATE reservations
         SET expires_at = ?, duration_minutes = ?, client_name = ?, broker_name = ?, updated_at = ?
         WHERE id = ?`;

  db.prepare(updateReservationSql).run(
    expiresAt,
    newDuration,
    nextClientName,
    nextBrokerName,
    new Date().toISOString(),
    req.params.id
  );

  db.prepare('UPDATE units SET expires_at = ?, reserved_by = ?, status = ? WHERE id = ?')
    .run(expiresAt, nextClientName, 'reserved', r.unit_id);

  insertLog(
    r.id,
    r.campaign_id,
    r.unit_identifier,
    'renewed',
    `Renovada por ${newDuration} minutos`,
    nextBrokerName
  );

  const updatedReservation = db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(req.params.id);

  res.json({ ok: true, expires_at: expiresAt, reservation: updatedReservation });
});


app.patch('/reservations/:id/sell', (req, res) => {
  const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id) as any;
  if (!r) return res.status(404).json({ error: 'Reservation not found' });

  db.prepare(`UPDATE reservations SET status = 'sold', updated_at = ? WHERE id = ?`)
    .run(new Date().toISOString(), req.params.id);

  db.prepare(`UPDATE units SET status = 'sold', reserved_by = NULL, expires_at = NULL WHERE id = ?`)
    .run(r.unit_id);

  insertLog(
    r.id,
    r.campaign_id,
    r.unit_identifier,
    'sold',
    `Unidade vendida para ${r.client_name}`,
    r.broker_name
  );

  res.json({ ok: true });
});

app.patch('/reservations/:id/cancel', (req, res) => {
  const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id) as any;
  if (!r) return res.status(404).json({ error: 'Reservation not found' });

  db.prepare(`UPDATE reservations SET status = 'cancelled', updated_at = ? WHERE id = ?`)
    .run(new Date().toISOString(), req.params.id);

  db.prepare(`UPDATE units SET status = 'available', reserved_by = NULL, expires_at = NULL WHERE id = ?`)
    .run(r.unit_id);

  insertLog(
    r.id,
    r.campaign_id,
    r.unit_identifier,
    'cancelled',
    `Unidade disponibilizada pra venda. Cliente anterior: ${r.client_name}`,
    r.broker_name
  );

  res.json({ ok: true });
});





//rota pra excluir campanha e tudo que tem relacionado a ela (unidades, reservas, logs)
app.delete('/campaigns/:id', (req, res) => {
  const { id } = req.params;

  const deleteUnits = db.prepare(`DELETE FROM units WHERE campaign_id = ?`);
  const deleteCampaign = db.prepare(`DELETE FROM campaigns WHERE id = ?`);

  const transaction = db.transaction(() => {
    deleteUnits.run(id);
    deleteCampaign.run(id);
  });

  try {
    transaction();
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao excluir campanha' });
  }
});


//rota pra edicao de campanha

app.patch('/campaigns/:id', (req, res) => {
  try {
    const { name, type, reservation_duration_minutes } = req.body;

    if (!name?.trim() || !type || !reservation_duration_minutes) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
    }

    const result = db.prepare(`
      UPDATE campaigns
      SET name = ?, type = ?, reservation_duration_minutes = ?, updated_at = ?
      WHERE id = ?
    `).run(
      String(name).trim(),
      type,
      Number(reservation_duration_minutes),
      new Date().toISOString(),
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Campanha não encontrada' });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao salvar campanha' });
  }
});

app.post('/campaigns/:id/units', (req, res) => {
  try {
    const { identifier, quadra, lote, area, valor_total } = req.body;
    const campaignId = req.params.id;

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as any;
    if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada' });

    const payload = {
      identifier: normalizeText(identifier),
      quadra: normalizeText(quadra) || null,
      lote: normalizeText(lote) || null,
      area: area ?? null,
      valor_total: parseMoney(valor_total),
    };

    const duplicate = findDuplicateUnit({
      campaignId,
      identifier: payload.identifier,
      quadra: payload.quadra,
      lote: payload.lote,
      type: campaign.type,
    });

    if (duplicate) {
      return res.status(409).json({
        error: campaign.type === 'APARTAMENTO'
          ? 'Já existe uma unidade com esse identificador'
          : 'Já existe uma unidade com essa quadra/lote',
      });
    }

    db.prepare(`
      INSERT INTO units (id, campaign_id, identifier, quadra, lote, area, valor_total, status, custom_data, reserved_by, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'available', ?, NULL, NULL, ?)
    `).run(
      randomUUID(),
      campaignId,
      payload.identifier,
      payload.quadra,
      payload.lote,
      payload.area ?? null,
      payload.valor_total,
      JSON.stringify({}),
      new Date().toISOString()
    );

    return res.json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao adicionar unidade' });
  }
});

app.delete('/units/:id', (req, res) => {
  db.prepare('DELETE FROM units WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.patch('/units/:id', (req, res) => {
  try {
    const { identifier, quadra, lote, area, valor_total } = req.body;

    const unit = db.prepare('SELECT * FROM units WHERE id = ?').get(req.params.id) as any;
    if (!unit) return res.status(404).json({ error: 'Unidade não encontrada' });

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(unit.campaign_id) as any;
    if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada' });

    const payload = {
      identifier: normalizeText(identifier),
      quadra: normalizeText(quadra) || null,
      lote: normalizeText(lote) || null,
      area: area ?? null,
      valor_total: parseMoney(valor_total),
    };

    const duplicate = findDuplicateUnit({
      campaignId: unit.campaign_id,
      identifier: payload.identifier,
      quadra: payload.quadra,
      lote: payload.lote,
      currentUnitId: req.params.id,
      type: campaign.type,
    });

    if (duplicate) {
      return res.status(409).json({
        error: campaign.type === 'APARTAMENTO'
          ? 'Já existe outra unidade com esse identificador'
          : 'Já existe outra unidade com essa quadra/lote',
      });
    }

    db.prepare(`
      UPDATE units
      SET identifier = ?, quadra = ?, lote = ?, area = ?, valor_total = ?
      WHERE id = ?
    `).run(
      payload.identifier,
      payload.quadra,
      payload.lote,
      payload.area ?? null,
      payload.valor_total,
      req.params.id
    );

    return res.json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao editar unidade' });
  }
});
app.post('/campaigns/:id/import-units', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Arquivo obrigatório' });

  const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<any>(sheet, { defval: '' });

  const insert = db.prepare(`
    INSERT INTO units (id, campaign_id, identifier, quadra, lote, area, valor_total, status, custom_data, reserved_by, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'available', ?, NULL, NULL, ?)
  `);

  const tx = db.transaction(() => {
    for (const row of rows) {
      const identifier = String(row.identificador ?? row.identifier ?? '').trim();
      const quadra = String(row.quadra ?? '').trim() || null;
      const lote = String(row.lote ?? '').trim() || null;
      const area = row.area !== '' ? Number(row.area) : null;
      const valor_total = row.valor_total !== '' ? Number(row.valor_total) : null;

      if (!identifier && !quadra) continue;

      insert.run(
        randomUUID(),
        req.params.id,
        identifier || `${quadra}-L${lote}`,
        quadra,
        lote,
        area,
        valor_total,
        JSON.stringify({}),
        new Date().toISOString()
      );
    }
  });

  tx();
  res.json({ ok: true });
});


app.listen(port, '0.0.0.0', () => {
  console.log(`API rodando em http://0.0.0.0:${port}`);
  console.log(`Banco em: ${process.cwd()}`);
});