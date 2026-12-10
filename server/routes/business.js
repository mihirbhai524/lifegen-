import express from 'express';
import { asyncRoute, requireAuth } from '../middleware.js';
import { randomId, nowIso } from '../lib/crypto.js';
import { normalizeEmail, validEmail, clampText, validBusinessData } from '../lib/validation.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';

export const businessRouter = express.Router();

/**
 * LEVEL 2 — BUSINESS SUITE AUTHENTICATION.
 * Every route requires a signed-in session. Every shop record is isolated by
 * shop_id, and every shop-scoped route verifies membership first. Users can
 * only read or write shops they belong to. No public or guest access.
 */

businessRouter.use(requireAuth);

const writeLimiter = new RateLimiter({ windowMs: 60 * 1000, max: 120 });

function writeLimited(req, res) {
  if (!writeLimiter.check(clientKey(req, `business:${req.user.id}`))) {
    res.status(429).json({ error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' });
    return false;
  }
  return true;
}

function getMembership(db, shopId, userId) {
  return db.prepare('select role from shop_members where shop_id = ? and user_id = ?').get(shopId, userId) || null;
}

function requireShopMember(req, res, next) {
  const shopId = String(req.params.shopId ?? '');
  const db = req.app.locals.db;
  const shop = db.prepare('select id, name, created_by, created_at from shops where id = ?').get(shopId);
  if (!shop) {
    return res.status(404).json({ error: 'Shop not found.', code: 'SHOP_NOT_FOUND' });
  }
  const membership = getMembership(db, shopId, req.user.id);
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this shop.', code: 'SHOP_FORBIDDEN' });
  }
  req.shop = shop;
  req.shopRole = membership.role;
  return next();
}

function requireShopOwner(req, res, next) {
  if (req.shopRole !== 'owner') {
    return res.status(403).json({ error: 'Only the shop owner can do this.', code: 'SHOP_OWNER_ONLY' });
  }
  return next();
}

function toBusinessData(db, shopId) {
  const parties = db.prepare('select * from parties where shop_id = ? order by created_at desc').all(shopId)
    .map((r) => ({ id: r.id, name: r.name, phone: r.phone, type: r.type, village: r.village, balance: r.balance, createdAt: r.created_at }));
  const inventory = db.prepare('select * from inventory_items where shop_id = ? order by created_at desc').all(shopId)
    .map((r) => ({ id: r.id, name: r.name, sku: r.sku, unit: r.unit, stock: r.stock, rate: r.rate, reorderLevel: r.reorder_level, createdAt: r.created_at }));
  const entries = db.prepare('select * from entries where shop_id = ? order by created_at desc').all(shopId)
    .map((r) => ({ id: r.id, kind: r.kind, partyId: r.party_id, partyName: r.party_name, itemId: r.item_id, itemName: r.item_name, quantity: r.quantity, rate: r.rate, amount: r.amount, paid: r.paid, date: r.date, note: r.note, createdAt: r.created_at }));
  const expenses = db.prepare('select * from expenses where shop_id = ? order by created_at desc').all(shopId)
    .map((r) => ({ id: r.id, category: r.category, amount: r.amount, date: r.date, note: r.note, createdAt: r.created_at }));
  return { parties, inventory, entries, expenses };
}

/* ---------- shops ---------- */

businessRouter.get('/shops', asyncRoute(async (req, res) => {
  const rows = req.app.locals.db.prepare(
    `select s.id, s.name, s.created_by, s.created_at, m.role as member_role
     from shops s join shop_members m on m.shop_id = s.id
     where m.user_id = ? order by s.created_at asc`,
  ).all(req.user.id);
  return res.json({
    shops: rows.map((r) => ({ id: r.id, name: r.name, role: r.member_role, createdAt: r.created_at })),
  });
}));

businessRouter.post('/shops', asyncRoute(async (req, res) => {
  if (!writeLimited(req, res)) return;
  const name = clampText(String(req.body?.name ?? '').trim(), 60);
  if (name.length < 2) {
    return res.status(400).json({ error: 'Shop name must be 2–60 characters.', code: 'INVALID_SHOP_NAME' });
  }
  const db = req.app.locals.db;
  const now = nowIso();
  const shop = { id: randomId('shop'), name, created_by: req.user.id, created_at: now };
  const run = db.transaction(() => {
    db.prepare('insert into shops (id, name, created_by, created_at) values (?, ?, ?, ?)').run(shop.id, shop.name, shop.created_by, shop.created_at);
    db.prepare("insert into shop_members (shop_id, user_id, role, joined_at) values (?, ?, 'owner', ?)").run(shop.id, req.user.id, now);
  });
  run();
  return res.status(201).json({ shop: { id: shop.id, name: shop.name, role: 'owner', createdAt: shop.created_at } });
}));

businessRouter.get('/shops/:shopId', requireShopMember, asyncRoute(async (req, res) => {
  const members = req.app.locals.db.prepare(
    `select m.user_id as userId, u.name, u.email, m.role, m.joined_at as joinedAt
     from shop_members m join users u on u.id = m.user_id where m.shop_id = ? order by m.joined_at asc`,
  ).all(req.shop.id);
  return res.json({
    shop: { id: req.shop.id, name: req.shop.name, role: req.shopRole, createdAt: req.shop.created_at },
    members,
  });
}));

businessRouter.post('/shops/:shopId/members', requireShopMember, requireShopOwner, asyncRoute(async (req, res) => {
  if (!writeLimited(req, res)) return;
  const email = normalizeEmail(req.body?.email ?? '');
  if (!validEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
  }
  const db = req.app.locals.db;
  const user = db.prepare('select id, name, email from users where email = ?').get(email);
  if (!user) {
    return res.status(404).json({ error: 'No account exists for this email. They must register first.', code: 'USER_NOT_FOUND' });
  }
  if (user.id === req.user.id) {
    return res.status(400).json({ error: 'You already belong to this shop.', code: 'ALREADY_MEMBER' });
  }
  db.prepare(
    `insert into shop_members (shop_id, user_id, role, joined_at) values (?, ?, 'member', ?)
     on conflict(shop_id, user_id) do update set role = 'member'`,
  ).run(req.shop.id, user.id, nowIso());
  return res.status(201).json({ member: { userId: user.id, name: user.name, email: user.email, role: 'member' } });
}));

/* ---------- shop data (isolated BusinessData document) ---------- */

businessRouter.get('/shops/:shopId/data', requireShopMember, asyncRoute(async (req, res) => {
  return res.json({ shopId: req.shop.id, data: toBusinessData(req.app.locals.db, req.shop.id) });
}));

businessRouter.put('/shops/:shopId/data', requireShopMember, asyncRoute(async (req, res) => {
  if (!writeLimited(req, res)) return;
  const problem = validBusinessData(req.body?.data);
  if (problem) {
    return res.status(400).json({ error: problem, code: 'INVALID_BUSINESS_DATA' });
  }
  const db = req.app.locals.db;
  const { parties, inventory, entries, expenses } = req.body.data;
  const now = nowIso();
  const run = db.transaction(() => {
    db.prepare('delete from parties where shop_id = ?').run(req.shop.id);
    db.prepare('delete from inventory_items where shop_id = ?').run(req.shop.id);
    db.prepare('delete from entries where shop_id = ?').run(req.shop.id);
    db.prepare('delete from expenses where shop_id = ?').run(req.shop.id);
    const putParty = db.prepare('insert into parties (id, shop_id, name, phone, type, village, balance, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of parties) putParty.run(p.id, req.shop.id, p.name, p.phone ?? '', p.type, p.village ?? '', p.balance ?? 0, p.createdAt || now);
    const putItem = db.prepare('insert into inventory_items (id, shop_id, name, sku, unit, stock, rate, reorder_level, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const item of inventory) putItem.run(item.id, req.shop.id, item.name, item.sku ?? '', item.unit ?? 'kg', item.stock ?? 0, item.rate ?? 0, item.reorderLevel ?? 0, item.createdAt || now);
    const putEntry = db.prepare('insert into entries (id, shop_id, kind, party_id, party_name, item_id, item_name, quantity, rate, amount, paid, date, note, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const entry of entries) putEntry.run(entry.id, req.shop.id, entry.kind, entry.partyId ?? '', entry.partyName ?? '', entry.itemId ?? '', entry.itemName ?? '', entry.quantity ?? 0, entry.rate ?? 0, entry.amount ?? 0, entry.paid ?? 0, entry.date ?? '', entry.note ?? '', entry.createdAt || now);
    const putExpense = db.prepare('insert into expenses (id, shop_id, category, amount, date, note, created_at) values (?, ?, ?, ?, ?, ?, ?)');
    for (const expense of expenses) putExpense.run(expense.id, req.shop.id, expense.category, expense.amount ?? 0, expense.date ?? '', expense.note ?? '', expense.createdAt || now);
  });
  run();
  return res.json({
    ok: true,
    counts: { parties: parties.length, inventory: inventory.length, entries: entries.length, expenses: expenses.length },
  });
}));
