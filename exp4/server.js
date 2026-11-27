const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;
const EXP3_DIR = __dirname;
const EXP3_DATA_FILE = path.join(EXP3_DIR, 'data.json');
const ALTERED_DATA_FILE = path.join(EXP3_DIR, 'altered_data.json');
const ALTER_SCHEMA_FILE = path.join(EXP3_DIR, 'altered_schema.json');

const EXP2_INPUT_FILE = path.join(EXP3_DIR, 'exp2_data_seed.json');
const COUNT_FILE = path.join(EXP3_DIR, 'count.json');

function getExp2InputPath() { return EXP2_INPUT_FILE; }

app.use(cors());
app.use(express.json());
app.use(express.static(EXP3_DIR));

function readJson(filePath, fallback = []) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error(`Read error: ${filePath}`, err.message);
    return fallback;
  }
}

function writeJson(filePath, value) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readCounts() {
  const counts = readJson(COUNT_FILE, {});
  return counts && typeof counts === 'object' && !Array.isArray(counts) ? counts : {};
}

function getUpdateCount(id) {
  const counts = readCounts();
  return Number(counts[String(id).toLowerCase()] || 0);
}

function incrementUpdateCount(id) {
  const counts = readCounts();
  const key = String(id).toLowerCase();
  counts[key] = Number(counts[key] || 0) + 1;
  writeJson(COUNT_FILE, counts);
  return counts[key];
}

function normalizeRecord(record) {
  const r = clone(record || {});
  r.customerId = String(r.customerId || '').trim();
  r.customerName = String(r.customerName || '').trim();
  r.mobileNumber = String(r.mobileNumber || '').trim();
  r.currentArrangement = {
    bays: Number(r.currentArrangement?.bays ?? r.bays ?? 3),
    shelvesPerBay: Number(r.currentArrangement?.shelvesPerBay ?? r.shelvesPerBay ?? 4),
    bayWidth: Number(r.currentArrangement?.bayWidth ?? r.bayWidth ?? 80),
    doorStyle: r.currentArrangement?.doorStyle || r.doorStyle || 'open',
    theme: r.currentArrangement?.theme || r.theme || 'oak'
  };
  r.customFields = r.customFields && typeof r.customFields === 'object' ? r.customFields : {};
  return r;
}

function readExp2() {
  const file = getExp2InputPath();
  const data = readJson(file, []);
  return Array.isArray(data) ? data.map(normalizeRecord) : [];
}

function readExp3() {
  const data = readJson(EXP3_DATA_FILE, []);
  return Array.isArray(data) ? data.map(normalizeRecord) : [];
}

function sameId(a, b) {
  return String(a || '').toLowerCase() === String(b || '').toLowerCase();
}

function findIndex(records, id) {
  return records.findIndex(r => sameId(r.customerId, id));
}

function nextCustomerId(...recordSets) {
  let max = 0;
  recordSets.flat().forEach(r => {
    const m = String(r.customerId || '').match(/^CUST-(\d+)$/i);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return `CUST-${String(max + 1).padStart(3, '0')}`;
}

function ensureExp3MatchesExp2() {
  const exp2 = readExp2();
  let exp3 = readExp3();
  const exp3Ids = new Set(exp3.map(r => r.customerId.toLowerCase()));
  let changed = false;
  exp2.forEach(r => {
    if (!exp3Ids.has(r.customerId.toLowerCase())) {
      exp3.push(clone(r));
      changed = true;
    }
  });
  if (changed) writeJson(EXP3_DATA_FILE, exp3);
  return { exp2, exp3 };
}

app.get('/api/data', (req, res) => {
  const { exp2, exp3 } = ensureExp3MatchesExp2();
  const altered = readJson(ALTERED_DATA_FILE, []);
  const schema = readJson(ALTER_SCHEMA_FILE, { fields: {} });
  res.json({ exp2Input: exp2, exp3Data: exp3, alteredData: altered, alteredSchema: schema, exp2SourcePath: getExp2InputPath() });
});

app.post('/api/customer', (req, res) => {
  const { customerName, mobileNumber, currentArrangement } = req.body || {};
  if (!String(customerName || '').trim()) return res.status(400).json({ error: 'Customer name is required.' });
  if (!String(mobileNumber || '').trim()) return res.status(400).json({ error: 'Mobile number is required.' });

  const exp2 = readExp2();
  const exp3 = readExp3();
  const id = nextCustomerId(exp2, exp3);
  const now = new Date().toISOString();
  const record = normalizeRecord({
    customerId: id,
    customerName,
    mobileNumber,
    currentArrangement,
    customFields: {},
    createdAt: now,
    updatedAt: now
  });

  exp2.push(clone(record));
  exp3.push(clone(record));
  writeJson(getExp2InputPath(), exp2);
  writeJson(EXP3_DATA_FILE, exp3);

  res.json({ success: true, message: `${id} added to EXP2 and EXP3.`, customer: record, exp2Input: exp2, exp3Data: exp3 });
});

app.put('/api/customer/:id', (req, res) => {
  const id = req.params.id;
  const { customerName, mobileNumber, currentArrangement } = req.body || {};
  const exp2 = readExp2();
  const exp3 = readExp3();
  const i2 = findIndex(exp2, id);
  const i3 = findIndex(exp3, id);
  if (i2 < 0 || i3 < 0) return res.status(404).json({ error: `Customer ${id} was not found.` });

  const updated = normalizeRecord({
    ...exp3[i3],
    customerName: String(customerName || '').trim(),
    mobileNumber: String(mobileNumber || '').trim(),
    currentArrangement,
    updatedAt: new Date().toISOString()
  });
  if (!updated.customerName || !updated.mobileNumber) return res.status(400).json({ error: 'Customer name and mobile number are required.' });

  exp2[i2] = { ...normalizeRecord(exp2[i2]), customerName: updated.customerName, mobileNumber: updated.mobileNumber, currentArrangement: clone(updated.currentArrangement), updatedAt: updated.updatedAt };
  exp3[i3] = updated;
  writeJson(getExp2InputPath(), exp2);
  writeJson(EXP3_DATA_FILE, exp3);
  const updateCount = incrementUpdateCount(id);
  res.json({ success: true, message: `${id} updated in EXP2 and EXP3.`, exp2Input: exp2, exp3Data: exp3, updateCount });
});

app.delete('/api/customer/:id', (req, res) => {
  const id = req.params.id;
  let exp2 = readExp2();
  let exp3 = readExp3();
  const exists = exp2.some(r => sameId(r.customerId, id)) || exp3.some(r => sameId(r.customerId, id));
  if (!exists) return res.status(404).json({ error: `Customer ${id} was not found.` });

  exp2 = exp2.filter(r => !sameId(r.customerId, id));
  exp3 = exp3.filter(r => !sameId(r.customerId, id));
  writeJson(getExp2InputPath(), exp2);
  writeJson(EXP3_DATA_FILE, exp3);
  res.json({ success: true, message: `${id} deleted from EXP2 and EXP3.`, exp2Input: exp2, exp3Data: exp3 });
});

app.post('/api/alter', (req, res) => {
  const { customerId, operation, fieldName, fieldValue } = req.body || {};
  if (!customerId) return res.status(400).json({ error: 'Select a customer first.' });
  if (!fieldName || !/^[A-Za-z_][A-Za-z0-9_ ]*$/.test(fieldName.trim())) return res.status(400).json({ error: 'Enter a valid field name.' });

  const exp3 = readExp3();
  const customer = exp3.find(r => sameId(r.customerId, customerId));
  if (!customer) return res.status(404).json({ error: `Customer ${customerId} was not found.` });

  let altered = readJson(ALTERED_DATA_FILE, []);
  let schema = readJson(ALTER_SCHEMA_FILE, { fields: {} });
  if (!schema.fields || typeof schema.fields !== 'object') schema = { fields: {} };

  const cleanName = fieldName.trim();
  const existingIndex = altered.findIndex(r => sameId(r.customerId, customerId));
  let entry = existingIndex >= 0 ? altered[existingIndex] : {
    customerId: customer.customerId,
    customerName: customer.customerName,
    fields: {},
    updatedAt: null
  };
  entry.customerName = customer.customerName;
  if (!entry.fields || typeof entry.fields !== 'object') entry.fields = {};

  if (operation === 'ADD_OR_UPDATE') {
    entry.fields[cleanName] = String(fieldValue ?? '');
    schema.fields[cleanName] = { type: 'string', required: false };
  } else if (operation === 'DELETE') {
    delete entry.fields[cleanName];
    delete schema.fields[cleanName];
  } else {
    return res.status(400).json({ error: 'Unsupported alteration.' });
  }

  entry.updatedAt = new Date().toISOString();
  if (existingIndex >= 0) altered[existingIndex] = entry;
  else altered.push(entry);

  writeJson(ALTERED_DATA_FILE, altered);
  writeJson(ALTER_SCHEMA_FILE, schema);
  res.json({ success: true, message: `Alteration saved for ${customerId}.`, alteredData: altered, alteredSchema: schema });
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'EXP4 standalone backend is running.' });
});

app.get('/api/count/:id', (req, res) => {
  const id = req.params.id;
  const customer = readExp3().find(r => sameId(r.customerId, id));
  if (!customer) return res.status(404).json({ error: `Customer ${id} was not found.` });
  res.json({ customerId: customer.customerId, count: getUpdateCount(id) });
});

app.listen(PORT, () => {
  console.log(`EXP4 standalone server running at http://localhost:${PORT}`);
  console.log(`Standalone EXP2 seed: ${getExp2InputPath()}`);
  console.log(`EXP3 data: ${EXP3_DATA_FILE}`);
  console.log(`Alterations: ${ALTERED_DATA_FILE}`);
});
