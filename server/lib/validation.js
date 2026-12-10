const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function validEmail(value) {
  return EMAIL_RE.test(String(value ?? '').trim());
}

export function validName(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed.length >= 2 && trimmed.length <= 80;
}

export function validPassword(value) {
  const password = String(value ?? '');
  return password.length >= 8 && password.length <= 256;
}

export function validRole(value) {
  return value === 'USER' || value === 'OWNER_ADMIN';
}

export function validLanguage(value) {
  return ['auto', 'en', 'hi', 'hinglish'].includes(value);
}

export function validModel(value) {
  return ['lifegen-core', 'gemini-flash', 'gemini-pro', 'openrouter-auto'].includes(value);
}

export function validMessages(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) return false;
  for (const message of value) {
    if (!message || typeof message !== 'object') return false;
    if (!['user', 'assistant', 'system'].includes(message.role)) return false;
    if (typeof message.content !== 'string' || message.content.length < 1 || message.content.length > 60000) return false;
  }
  return true;
}

export function clampText(value, max) {
  return String(value ?? '').slice(0, max);
}

/* ---------- business suite validation (server-side, per-shop isolation) ---------- */

const PARTY_TYPES = new Set(['customer', 'supplier', 'both']);
const ENTRY_KINDS = new Set(['sale', 'purchase', 'payment-in', 'payment-out']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecordId(value) {
  return typeof value === 'string' && value.length >= 1 && value.length <= 120;
}

function isMoney(value) {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 1e12;
}

function validPartyRecord(party) {
  if (!party || typeof party !== 'object') return 'Each party must be an object.';
  if (!isRecordId(party.id)) return 'Party id is invalid.';
  if (typeof party.name !== 'string' || !party.name.trim() || party.name.length > 120) return 'Party name is required (max 120 characters).';
  if (party.phone !== undefined && (typeof party.phone !== 'string' || party.phone.length > 30)) return 'Party phone is invalid.';
  if (!PARTY_TYPES.has(party.type)) return 'Party type must be customer, supplier or both.';
  if (party.village !== undefined && (typeof party.village !== 'string' || party.village.length > 120)) return 'Party village is invalid.';
  if (party.balance !== undefined && !isMoney(party.balance)) return 'Party balance is invalid.';
  return null;
}

function validItemRecord(item) {
  if (!item || typeof item !== 'object') return 'Each inventory item must be an object.';
  if (!isRecordId(item.id)) return 'Inventory item id is invalid.';
  if (typeof item.name !== 'string' || !item.name.trim() || item.name.length > 120) return 'Inventory item name is required (max 120 characters).';
  if (item.sku !== undefined && (typeof item.sku !== 'string' || item.sku.length > 60)) return 'Item SKU is invalid.';
  if (item.unit !== undefined && (typeof item.unit !== 'string' || item.unit.length > 20)) return 'Item unit is invalid.';
  for (const field of ['stock', 'rate', 'reorderLevel']) {
    if (item[field] !== undefined && !isMoney(item[field])) return `Item ${field} is invalid.`;
  }
  return null;
}

function validEntryRecord(entry) {
  if (!entry || typeof entry !== 'object') return 'Each entry must be an object.';
  if (!isRecordId(entry.id)) return 'Entry id is invalid.';
  if (!ENTRY_KINDS.has(entry.kind)) return 'Entry kind is invalid.';
  for (const field of ['partyId', 'partyName', 'itemId', 'itemName', 'note']) {
    if (entry[field] !== undefined && (typeof entry[field] !== 'string' || entry[field].length > 500)) return `Entry ${field} is invalid.`;
  }
  for (const field of ['quantity', 'rate', 'amount', 'paid']) {
    if (entry[field] !== undefined && !isMoney(entry[field])) return `Entry ${field} is invalid.`;
  }
  if (entry.date !== undefined && entry.date !== '' && (typeof entry.date !== 'string' || !DATE_RE.test(entry.date))) {
    return 'Entry date must be YYYY-MM-DD.';
  }
  return null;
}

function validExpenseRecord(expense) {
  if (!expense || typeof expense !== 'object') return 'Each expense must be an object.';
  if (!isRecordId(expense.id)) return 'Expense id is invalid.';
  if (typeof expense.category !== 'string' || !expense.category.trim() || expense.category.length > 120) {
    return 'Expense category is required (max 120 characters).';
  }
  if (!isMoney(expense.amount)) return 'Expense amount is invalid.';
  if (expense.date !== undefined && expense.date !== '' && (typeof expense.date !== 'string' || !DATE_RE.test(expense.date))) {
    return 'Expense date must be YYYY-MM-DD.';
  }
  if (expense.note !== undefined && (typeof expense.note !== 'string' || expense.note.length > 500)) return 'Expense note is invalid.';
  return null;
}

const COLLECTION_LIMITS = { parties: 2000, inventory: 2000, entries: 10000, expenses: 5000 };

/** Returns an error string when the payload is invalid, otherwise null. */
export function validBusinessData(data) {
  if (!data || typeof data !== 'object') return 'Business data must be an object.';
  for (const key of ['parties', 'inventory', 'entries', 'expenses']) {
    if (!Array.isArray(data[key])) return `Business data "${key}" must be an array.`;
    if (data[key].length > COLLECTION_LIMITS[key]) return `Too many ${key} (max ${COLLECTION_LIMITS[key]}).`;
  }
  const seen = new Set();
  for (const collection of ['parties', 'inventory', 'entries', 'expenses']) {
    for (const record of data[collection]) {
      if (!record || typeof record !== 'object' || !isRecordId(record.id)) return `Invalid record id in ${collection}.`;
      if (seen.has(record.id)) return `Duplicate record id "${record.id}".`;
      seen.add(record.id);
    }
  }
  for (const party of data.parties) {
    const problem = validPartyRecord(party);
    if (problem) return problem;
  }
  for (const item of data.inventory) {
    const problem = validItemRecord(item);
    if (problem) return problem;
  }
  for (const entry of data.entries) {
    const problem = validEntryRecord(entry);
    if (problem) return problem;
  }
  for (const expense of data.expenses) {
    const problem = validExpenseRecord(expense);
    if (problem) return problem;
  }
  return null;
}
