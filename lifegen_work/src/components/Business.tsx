import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CircleDollarSign,
  Download,
  Edit3,
  IndianRupee,
  LayoutDashboard,
  PackagePlus,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import type { ApiSettings, BusinessData, BusinessEntry, BusinessModule, Expense, InventoryItem, NavView, Party, Shop, ShopMember } from '../types/lifegen';
import { askAI } from '../services/aiService';
import { useServerBusiness } from '../services/businessApi';
import {
  addBusinessEntry,
  addExpense,
  addInventoryItem,
  addParty,
  businessTotals,
  removeBusinessEntry,
  removeExpense,
  removeParty,
  rowsToCsv,
} from '../services/businessService';
import { downloadText, formatCurrency, uid } from '../utils/storage';
import { Badge, Button, Card, EmptyState, Field, Input, Markdown, PageHeader, Select, StatCard } from './Primitives';

const moduleMeta: Record<BusinessModule, { title: string; description: string; icon: typeof Users }> = {
  'kisan-parties': { title: 'Party Manager', description: 'Manage customers, suppliers, contact details and live outstanding balances.', icon: Users },
  'kisan-transactions': { title: 'Transaction Ledger', description: 'A combined, searchable record of sales, purchases, payments and expenses.', icon: ReceiptText },
  'kisan-inventory': { title: 'Inventory Manager', description: 'Track stock, valuation, units and reorder levels. Sales and purchases update stock automatically.', icon: Boxes },
  'kisan-sales': { title: 'Sales Manager', description: 'Record sales, received amounts and dues. Stock and party balances update automatically.', icon: ShoppingCart },
  'kisan-purchases': { title: 'Purchase Manager', description: 'Record supplier purchases, paid amounts and payables with automatic stock updates.', icon: CircleDollarSign },
  'kisan-payments': { title: 'Payment Manager', description: 'Record money received from customers and paid to suppliers.', icon: WalletCards },
  'kisan-expenses': { title: 'Expense Manager', description: 'Track operating expenses and understand where your money is going.', icon: TrendingDown },
};

const moduleLinks: Array<{ id: BusinessModule; label: string }> = [
  { id: 'kisan-parties', label: 'Parties' },
  { id: 'kisan-inventory', label: 'Inventory' },
  { id: 'kisan-sales', label: 'Sales' },
  { id: 'kisan-purchases', label: 'Purchases' },
  { id: 'kisan-payments', label: 'Payments' },
  { id: 'kisan-expenses', label: 'Expenses' },
  { id: 'kisan-transactions', label: 'Ledger' },
];

function dateToday() {
  return new Date().toISOString().slice(0, 10);
}

function ShopBar({ shops, shopId, onSelect, onCreate, loading, role }: {
  shops: Shop[];
  shopId: string | null;
  onSelect: (id: string) => void;
  onCreate: (name: string) => Promise<void>;
  loading: boolean;
  role: 'owner' | 'member' | null;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Shop name must be 2–60 characters.');
      return;
    }
    setSaving(true);
    try {
      await onCreate(name.trim());
      setName('');
      setCreating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create shop.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="mb-5 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <LayoutDashboard className="h-4 w-4 text-violet-300" />
          <span className="text-xs font-medium text-slate-300">Shop</span>
        </div>
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={shopId ?? ''}
            onChange={(event) => onSelect(event.target.value)}
            disabled={loading || !shops.length}
            className="h-10 flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-3 text-sm text-slate-100 outline-none focus:border-violet-400/60"
            aria-label="Active shop"
          >
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name} · {shop.role}
              </option>
            ))}
          </select>
          {role && <Badge tone={role === 'owner' ? 'amber' : 'slate'}>{role === 'owner' ? 'Owner' : 'Member'}</Badge>}
          {!creating ? (
            <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" />New shop
            </Button>
          ) : (
            <form onSubmit={(event) => void create(event)} className="flex gap-2">
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Shop name" className="h-9 text-xs sm:w-44" />
              <Button size="sm" type="submit" loading={saving}>Save</Button>
              <Button size="sm" variant="ghost" type="button" onClick={() => { setCreating(false); setName(''); setError(''); }}>
                Cancel
              </Button>
            </form>
          )}
        </div>
      </div>
      {error && <p className="mt-2 text-[11px] text-rose-300">{error}</p>}
    </Card>
  );
}

function ShopTeamCard({ members, shopRole, onAdd }: {
  members: ShopMember[];
  shopRole: 'owner' | 'member' | null;
  onAdd: (email: string) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const add = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setDone('');
    setSaving(true);
    try {
      await onAdd(email.trim());
      setDone(`${email.trim()} can now access this shop.`);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="mt-5 p-5">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-violet-300" />
        <h2 className="text-sm font-semibold text-white">Shop access</h2>
        <Badge tone="slate">{members.length}</Badge>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">Only members listed here can see this shop&apos;s records. Each shop is fully isolated.</p>
      <div className="mt-4 space-y-2">
        {members.map((member) => (
          <div key={member.userId} className="flex items-center gap-3 rounded-xl bg-white/[0.025] p-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-xs font-semibold text-violet-200">
              {member.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-200">{member.name}</p>
              <p className="truncate text-[10px] text-slate-500">{member.email}</p>
            </div>
            <Badge tone={member.role === 'owner' ? 'amber' : 'slate'}>{member.role}</Badge>
          </div>
        ))}
      </div>
      {shopRole === 'owner' ? (
        <form onSubmit={(event) => void add(event)} className="mt-4 flex flex-col gap-2 border-t border-white/[0.06] pt-4 sm:flex-row">
          <Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" type="email" required className="h-10 flex-1 text-xs" />
          <Button size="sm" type="submit" loading={saving} className="h-10">
            <Plus className="h-3.5 w-3.5" />Give access
          </Button>
        </form>
      ) : (
        <p className="mt-4 border-t border-white/[0.06] pt-3 text-[10px] text-slate-600">Only the shop owner can add members.</p>
      )}
      {error && <p className="mt-2 text-[11px] text-rose-300">{error}</p>}
      {done && <p className="mt-2 text-[11px] text-emerald-300">{done}</p>}
    </Card>
  );
}

function entryLabel(kind: BusinessEntry['kind']) {
  return { sale: 'Sale', purchase: 'Purchase', 'payment-in': 'Payment received', 'payment-out': 'Payment paid' }[kind];
}

function TableShell({ children, empty }: { children: ReactNode; empty?: boolean }) {
  if (empty) return null;
  return <div className="overflow-x-auto"><table className="w-full min-w-[680px] border-collapse text-left">{children}</table></div>;
}

function Th({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <th className={`border-b border-white/[0.07] px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600 ${className}`}>{children}</th>;
}

function Td({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <td className={`border-b border-white/[0.045] px-4 py-3.5 text-xs text-slate-400 ${className}`}>{children}</td>;
}

export function BusinessDashboard({ apiSettings, onNavigate }: { apiSettings: ApiSettings; onNavigate: (view: NavView) => void }) {
  const biz = useServerBusiness();
  const data = biz.data;
  const [insight, setInsight] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const totals = useMemo(() => businessTotals(data), [data]);
  const recent = [
    ...data.entries.map((entry) => ({ id: entry.id, date: entry.date, title: entryLabel(entry.kind), name: entry.partyName, amount: entry.amount, incoming: entry.kind === 'sale' || entry.kind === 'payment-in' })),
    ...data.expenses.map((expense) => ({ id: expense.id, date: expense.date, title: expense.category, name: 'Expense', amount: expense.amount, incoming: false })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  const last7 = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const sales = data.entries.filter((entry) => entry.kind === 'sale' && entry.date === key).reduce((sum, entry) => sum + entry.amount, 0);
    return { label: date.toLocaleDateString([], { weekday: 'short' }), sales };
  });
  const maxSales = Math.max(...last7.map((day) => day.sales), 1);
  const getInsight = async () => {
    setLoading(true);
    setError('');
    try {
      const summary = JSON.stringify({ totals: { ...totals, lowStock: totals.lowStock.length }, parties: data.parties.length, inventoryItems: data.inventory.length, recentEntries: recent }, null, 2);
      const result = await askAI({
        messages: [{ role: 'user', content: `Analyze this real business data and give 4 concise, practical insights and 3 next actions. Do not invent missing numbers.\n${summary}` }],
        modelId: 'gemini-pro',
        language: 'auto',
        memory: apiSettings.customMemory, temperature: apiSettings.temperature,
        systemPrompt: 'You are a practical small-business analyst. Ground every statement in the supplied records. If data is sparse, say what to record next rather than inventing benchmarks.',
        liveSearchEnabled: false,
      });
      setInsight(result.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate insights.');
    } finally {
      setLoading(false);
    }
  };
  const exportData = () => {
    const rows = data.entries.map((entry) => ({ Date: entry.date, Type: entryLabel(entry.kind), Party: entry.partyName, Item: entry.itemName || '', Amount: entry.amount, Paid: entry.paid, Note: entry.note }));
    downloadText(`lifegen-business-${dateToday()}.csv`, rowsToCsv(rows), 'text/csv;charset=utf-8');
  };
  const hasData = data.parties.length || data.inventory.length || data.entries.length || data.expenses.length;

  return (
    <div>
      <PageHeader eyebrow="Kisan Business Suite" title="Business Dashboard" description="A live view of your sales, stock, cash records and outstanding balances." actions={<><Button variant="secondary" onClick={exportData} disabled={!data.entries.length}><Download className="h-4 w-4" />Export ledger</Button><Button onClick={() => void getInsight()} loading={loading}><Sparkles className="h-4 w-4" />AI insights</Button></>} />
      <ShopBar shops={biz.shops} shopId={biz.shopId} onSelect={biz.selectShop} onCreate={biz.createShop} loading={biz.loading} role={biz.shopRole} />
      {biz.loading && <div className="mb-5 flex items-center gap-2 text-xs text-slate-500"><span className="h-3 w-3 animate-spin rounded-full border border-violet-400/40 border-t-violet-300" />Loading your private shop…</div>}
      {biz.error && <div className="mb-5 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-xs text-rose-200">{biz.error}</div>}
      {biz.migrated && <div className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-xs text-emerald-200">Your existing records were moved into your private shop. Nothing was deleted.</div>}
      <ShopTeamCard members={biz.members} shopRole={biz.shopRole} onAdd={biz.addMember} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total sales" value={formatCurrency(totals.sales)} detail={`${data.entries.filter((entry) => entry.kind === 'sale').length} sale records`} icon={TrendingUp} tone="green" />
        <StatCard label="Receivables" value={formatCurrency(totals.receivables)} detail="Positive party balances" icon={ArrowUpRight} tone="cyan" />
        <StatCard label="Payables" value={formatCurrency(totals.payables)} detail="Supplier balances" icon={ArrowDownLeft} tone="amber" />
        <StatCard label="Inventory value" value={formatCurrency(totals.inventoryValue)} detail={`${data.inventory.length} items · ${totals.lowStock.length} low stock`} icon={Boxes} tone="violet" />
      </div>
      {!hasData && <Card className="mt-5 p-6"><div className="flex flex-col items-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300"><LayoutDashboard className="h-6 w-6" /></div><h2 className="mt-4 text-lg font-medium text-white">Set up your business workspace</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Start with parties and inventory. Every dashboard metric will then be calculated from your real records.</p><div className="mt-5 flex flex-wrap justify-center gap-2"><Button onClick={() => onNavigate('kisan-parties')}><Users className="h-4 w-4" />Add parties</Button><Button variant="secondary" onClick={() => onNavigate('kisan-inventory')}><Boxes className="h-4 w-4" />Add inventory</Button></div></div></Card>}
      {error && <div className="mt-5 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-sm text-rose-200">{error}</div>}
      {insight && <Card className="mt-5 border-violet-400/20 p-5"><div className="mb-3 flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-300" /><h2 className="text-sm font-semibold text-white">AI business insights</h2><Badge tone="violet">Based on your records</Badge></div><Markdown content={insight} /></Card>}
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <Card className="p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Sales activity</h2><p className="mt-1 text-[10px] text-slate-500">Last 7 days</p></div><Badge tone="green">{formatCurrency(last7.reduce((sum, day) => sum + day.sales, 0))}</Badge></div><div className="mt-7 flex h-44 items-end gap-2 sm:gap-4">{last7.map((day, index) => <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><span className="text-[9px] text-slate-600">{day.sales ? formatCurrency(day.sales) : ''}</span><div className="w-full max-w-10 rounded-t-lg bg-gradient-to-t from-violet-600/60 to-cyan-400/70 transition-all" style={{ height: `${Math.max(4, (day.sales / maxSales) * 130)}px` }} title={formatCurrency(day.sales)} /><span className="text-[10px] text-slate-600">{day.label}</span></div>)}</div></Card>
        <Card className="p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Stock alerts</h2><button onClick={() => onNavigate('kisan-inventory')} className="text-[11px] text-violet-300">Manage</button></div>{totals.lowStock.length ? <div className="mt-4 space-y-3">{totals.lowStock.slice(0, 5).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl bg-amber-400/[0.04] p-3"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-slate-300">{item.name}</p><p className="mt-0.5 text-[10px] text-slate-600">Reorder at {item.reorderLevel} {item.unit}</p></div><Badge tone="amber">{item.stock} {item.unit}</Badge></div>)}</div> : <div className="py-9 text-center"><Boxes className="mx-auto h-6 w-6 text-slate-700" /><p className="mt-3 text-xs text-slate-500">No low-stock alerts.</p></div>}<div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-4"><div><p className="text-[10px] text-slate-600">Expenses</p><p className="mt-1 text-sm font-medium text-rose-300">{formatCurrency(totals.expenses)}</p></div><div><p className="text-[10px] text-slate-600">Purchases</p><p className="mt-1 text-sm font-medium text-amber-300">{formatCurrency(totals.purchases)}</p></div></div></Card>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <Card className="overflow-hidden"><div className="flex items-center justify-between p-5 pb-3"><h2 className="text-sm font-semibold text-white">Recent transactions</h2><button onClick={() => onNavigate('kisan-transactions')} className="text-[11px] text-violet-300">Open ledger</button></div>{recent.length ? <TableShell><thead className="bg-white/[0.02]"><tr><Th>Date</Th><Th>Type</Th><Th>Party / Note</Th><Th className="text-right">Amount</Th></tr></thead><tbody>{recent.map((entry) => <tr key={entry.id}><Td>{entry.date}</Td><Td><Badge tone={entry.incoming ? 'green' : 'slate'}>{entry.title}</Badge></Td><Td>{entry.name}</Td><Td className={`text-right font-medium ${entry.incoming ? 'text-emerald-300' : 'text-slate-300'}`}>{entry.incoming ? '+' : '-'}{formatCurrency(entry.amount)}</Td></tr>)}</tbody></TableShell> : <p className="px-5 pb-6 pt-3 text-xs text-slate-600">Your recent records will appear here.</p>}</Card>
        <Card className="p-5"><h2 className="text-sm font-semibold text-white">Quick actions</h2><div className="mt-4 grid grid-cols-2 gap-2">{[{ label: 'New sale', icon: ShoppingCart, view: 'kisan-sales' as NavView }, { label: 'New purchase', icon: CircleDollarSign, view: 'kisan-purchases' as NavView }, { label: 'Record payment', icon: WalletCards, view: 'kisan-payments' as NavView }, { label: 'Add expense', icon: ReceiptText, view: 'kisan-expenses' as NavView }, { label: 'Add party', icon: Users, view: 'kisan-parties' as NavView }, { label: 'Add stock item', icon: PackagePlus, view: 'kisan-inventory' as NavView }].map((action) => { const Icon = action.icon; return <button key={action.label} onClick={() => onNavigate(action.view)} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-violet-400/25 hover:bg-violet-500/[0.06]"><Icon className="h-4 w-4 text-violet-300" /><span className="mt-2 block text-[11px] text-slate-300">{action.label}</span></button>; })}</div><div className="mt-4 flex items-center gap-1 text-[10px] text-slate-600"><CalendarDays className="h-3 w-3" />Synced to your private shop · visible only to its members</div></Card>
      </div>
    </div>
  );
}

export function BusinessSuiteView({ module, onNavigate }: { module: BusinessModule; onNavigate: (view: NavView) => void }) {
  const biz = useServerBusiness();
  const data = biz.data;
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState('');
  const [party, setParty] = useState({ name: '', phone: '', type: 'customer' as Party['type'], village: '', balance: '' });
  const [item, setItem] = useState({ name: '', sku: '', unit: 'kg', stock: '', rate: '', reorderLevel: '' });
  const [entry, setEntry] = useState({ partyId: '', itemId: '', quantity: '', rate: '', paid: '', date: dateToday(), note: '' });
  const [payment, setPayment] = useState({ partyId: '', amount: '', kind: 'payment-in' as BusinessEntry['kind'], date: dateToday(), note: '' });
  const [expense, setExpense] = useState({ category: '', amount: '', date: dateToday(), note: '' });
  const [error, setError] = useState('');
  const meta = moduleMeta[module];
  const Icon = meta.icon;
  const commit = (next: BusinessData) => biz.commit(next);
  const filteredParties = data.parties.filter((partyItem) => `${partyItem.name} ${partyItem.phone} ${partyItem.village}`.toLowerCase().includes(query.toLowerCase()));
  const filteredInventory = data.inventory.filter((inventoryItem) => `${inventoryItem.name} ${inventoryItem.sku}`.toLowerCase().includes(query.toLowerCase()));
  const moduleEntries = data.entries.filter((candidate) => {
    if (module === 'kisan-sales') return candidate.kind === 'sale';
    if (module === 'kisan-purchases') return candidate.kind === 'purchase';
    if (module === 'kisan-payments') return candidate.kind === 'payment-in' || candidate.kind === 'payment-out';
    return true;
  }).filter((candidate) => `${candidate.partyName} ${candidate.itemName || ''} ${candidate.note}`.toLowerCase().includes(query.toLowerCase()));
  const filteredExpenses = data.expenses.filter((expenseItem) => `${expenseItem.category} ${expenseItem.note}`.toLowerCase().includes(query.toLowerCase()));
  const ledgerRows = [
    ...data.entries.map((ledgerEntry) => ({
      id: ledgerEntry.id,
      source: 'entry' as const,
      date: ledgerEntry.date,
      type: entryLabel(ledgerEntry.kind),
      party: ledgerEntry.partyName,
      detail: ledgerEntry.itemName ? `${ledgerEntry.itemName} · ${ledgerEntry.quantity}` : ledgerEntry.note || '—',
      amount: ledgerEntry.amount,
      paid: ledgerEntry.paid,
      kind: ledgerEntry.kind,
      incoming: ledgerEntry.kind === 'sale' || ledgerEntry.kind === 'payment-in',
    })),
    ...data.expenses.map((ledgerExpense) => ({
      id: ledgerExpense.id,
      source: 'expense' as const,
      date: ledgerExpense.date,
      type: 'Expense',
      party: ledgerExpense.category,
      detail: ledgerExpense.note || '—',
      amount: ledgerExpense.amount,
      paid: 0,
      kind: 'expense' as const,
      incoming: false,
    })),
  ].filter((row) => `${row.type} ${row.party} ${row.detail}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const saveParty = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!party.name.trim()) return setError('Party name is required.');
    if (editingId) {
      commit({ ...data, parties: data.parties.map((candidate) => candidate.id === editingId ? { ...candidate, name: party.name.trim(), phone: party.phone.trim(), type: party.type, village: party.village.trim(), balance: Number(party.balance) || 0 } : candidate) });
      setEditingId('');
    } else {
      const nextParty: Party = { id: uid('party'), name: party.name.trim(), phone: party.phone.trim(), type: party.type, village: party.village.trim(), balance: Number(party.balance) || 0, createdAt: new Date().toISOString() };
      commit(addParty(data, nextParty));
    }
    setParty({ name: '', phone: '', type: 'customer', village: '', balance: '' });
  };

  const saveItem = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!item.name.trim()) return setError('Item name is required.');
    if (editingId) {
      commit({ ...data, inventory: data.inventory.map((candidate) => candidate.id === editingId ? { ...candidate, name: item.name.trim(), sku: item.sku.trim(), unit: item.unit, stock: Number(item.stock) || 0, rate: Number(item.rate) || 0, reorderLevel: Number(item.reorderLevel) || 0 } : candidate) });
      setEditingId('');
    } else {
      const nextItem: InventoryItem = { id: uid('item'), name: item.name.trim(), sku: item.sku.trim() || `SKU-${String(data.inventory.length + 1).padStart(3, '0')}`, unit: item.unit, stock: Number(item.stock) || 0, rate: Number(item.rate) || 0, reorderLevel: Number(item.reorderLevel) || 0, createdAt: new Date().toISOString() };
      commit(addInventoryItem(data, nextItem));
    }
    setItem({ name: '', sku: '', unit: 'kg', stock: '', rate: '', reorderLevel: '' });
  };

  const saveEntry = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const selectedParty = data.parties.find((candidate) => candidate.id === entry.partyId);
    const selectedItem = data.inventory.find((candidate) => candidate.id === entry.itemId);
    const quantity = Number(entry.quantity);
    const rate = Number(entry.rate);
    if (!selectedParty) return setError('Please select a party.');
    if (!selectedItem) return setError('Please select an inventory item.');
    if (!quantity || quantity <= 0 || rate < 0) return setError('Enter a valid quantity and rate.');
    const kind = module === 'kisan-sales' ? 'sale' : 'purchase';
    if (kind === 'sale' && selectedItem.stock < quantity) return setError(`Only ${selectedItem.stock} ${selectedItem.unit} available in stock.`);
    const amount = Number((quantity * rate).toFixed(2));
    const paid = Math.min(amount, Math.max(0, Number(entry.paid) || 0));
    const nextEntry: BusinessEntry = { id: uid(kind), kind, partyId: selectedParty.id, partyName: selectedParty.name, itemId: selectedItem.id, itemName: selectedItem.name, quantity, rate, amount, paid, date: entry.date, note: entry.note.trim(), createdAt: new Date().toISOString() };
    commit(addBusinessEntry(data, nextEntry));
    setEntry({ partyId: '', itemId: '', quantity: '', rate: '', paid: '', date: dateToday(), note: '' });
  };

  const savePayment = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const selectedParty = data.parties.find((candidate) => candidate.id === payment.partyId);
    const amount = Number(payment.amount);
    if (!selectedParty) return setError('Please select a party.');
    if (!amount || amount <= 0) return setError('Enter a valid payment amount.');
    const nextEntry: BusinessEntry = { id: uid('payment'), kind: payment.kind, partyId: selectedParty.id, partyName: selectedParty.name, quantity: 0, rate: 0, amount, paid: amount, date: payment.date, note: payment.note.trim(), createdAt: new Date().toISOString() };
    commit(addBusinessEntry(data, nextEntry));
    setPayment({ partyId: '', amount: '', kind: 'payment-in', date: dateToday(), note: '' });
  };

  const saveExpense = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const amount = Number(expense.amount);
    if (!expense.category.trim() || !amount || amount <= 0) return setError('Enter a category and valid amount.');
    const nextExpense: Expense = { id: uid('expense'), category: expense.category.trim(), amount, date: expense.date, note: expense.note.trim(), createdAt: new Date().toISOString() };
    commit(addExpense(data, nextExpense));
    setExpense({ category: '', amount: '', date: dateToday(), note: '' });
  };

  const exportModule = () => {
    let rows: Array<Record<string, string | number>> = [];
    if (module === 'kisan-parties') rows = data.parties.map((itemToExport) => ({ Name: itemToExport.name, Phone: itemToExport.phone, Type: itemToExport.type, Village: itemToExport.village, Balance: itemToExport.balance }));
    else if (module === 'kisan-inventory') rows = data.inventory.map((itemToExport) => ({ Item: itemToExport.name, SKU: itemToExport.sku, Stock: itemToExport.stock, Unit: itemToExport.unit, Rate: itemToExport.rate, ReorderLevel: itemToExport.reorderLevel }));
    else if (module === 'kisan-expenses') rows = data.expenses.map((itemToExport) => ({ Date: itemToExport.date, Category: itemToExport.category, Amount: itemToExport.amount, Note: itemToExport.note }));
    else if (module === 'kisan-transactions') rows = [
      ...data.entries.map((itemToExport) => ({ Date: itemToExport.date, Type: entryLabel(itemToExport.kind), Party: itemToExport.partyName, Item: itemToExport.itemName || '', Amount: itemToExport.amount, Note: itemToExport.note })),
      ...data.expenses.map((itemToExport) => ({ Date: itemToExport.date, Type: 'Expense', Party: '', Item: itemToExport.category, Amount: itemToExport.amount, Note: itemToExport.note })),
    ];
    else rows = moduleEntries.map((itemToExport) => ({ Date: itemToExport.date, Type: entryLabel(itemToExport.kind), Party: itemToExport.partyName, Item: itemToExport.itemName || '', Quantity: itemToExport.quantity, Rate: itemToExport.rate, Amount: itemToExport.amount, Paid: itemToExport.paid, Note: itemToExport.note }));
    downloadText(`${module}-${dateToday()}.csv`, rowsToCsv(rows), 'text/csv;charset=utf-8');
  };

  const hasRows = module === 'kisan-parties'
    ? filteredParties.length
    : module === 'kisan-inventory'
      ? filteredInventory.length
      : module === 'kisan-expenses'
        ? filteredExpenses.length
        : module === 'kisan-transactions'
          ? ledgerRows.length
          : moduleEntries.length;

  return (
    <div>
      <PageHeader eyebrow="Kisan Business Suite" title={meta.title} description={meta.description} actions={<><Button variant="secondary" onClick={() => onNavigate('business-dashboard')}><LayoutDashboard className="h-4 w-4" />Dashboard</Button><Button variant="secondary" onClick={exportModule}><Download className="h-4 w-4" />Export CSV</Button></>} />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">{moduleLinks.map((link) => <button key={link.id} onClick={() => { setQuery(''); setEditingId(''); onNavigate(link.id); }} className={`shrink-0 rounded-xl border px-3 py-2 text-xs transition ${module === link.id ? 'border-violet-400/30 bg-violet-500/15 text-violet-200' : 'border-white/[0.07] bg-white/[0.025] text-slate-500 hover:text-slate-200'}`}>{link.label}</button>)}</div>
      <ShopBar shops={biz.shops} shopId={biz.shopId} onSelect={biz.selectShop} onCreate={biz.createShop} loading={biz.loading} role={biz.shopRole} />
      {biz.loading && <div className="mb-5 flex items-center gap-2 text-xs text-slate-500"><span className="h-3 w-3 animate-spin rounded-full border border-violet-400/40 border-t-violet-300" />Loading your private shop…</div>}
      {biz.error && <div className="mb-5 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-xs text-rose-200">{biz.error}</div>}

      {module === 'kisan-parties' && <Card className="mb-5 p-5"><form onSubmit={saveParty}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Field label="Party name"><Input value={party.name} onChange={(event) => setParty({ ...party, name: event.target.value })} placeholder="Customer / supplier name" /></Field><Field label="Phone"><Input value={party.phone} onChange={(event) => setParty({ ...party, phone: event.target.value })} placeholder="Mobile number" /></Field><Field label="Type"><Select value={party.type} onChange={(event) => setParty({ ...party, type: event.target.value as Party['type'] })}><option value="customer">Customer</option><option value="supplier">Supplier</option><option value="both">Both</option></Select></Field><Field label="Village / city"><Input value={party.village} onChange={(event) => setParty({ ...party, village: event.target.value })} placeholder="Location" /></Field><Field label="Opening balance" hint="Positive receivable, negative payable"><Input type="number" value={party.balance} onChange={(event) => setParty({ ...party, balance: event.target.value })} placeholder="0" /></Field></div><div className="mt-4 flex justify-end gap-2"><Button type="submit"><Plus className="h-4 w-4" />{editingId ? 'Update party' : 'Add party'}</Button>{editingId && <Button type="button" variant="ghost" onClick={() => { setEditingId(''); setParty({ name: '', phone: '', type: 'customer', village: '', balance: '' }); }}>Cancel edit</Button>}</div></form></Card>}

      {module === 'kisan-inventory' && <Card className="mb-5 p-5"><form onSubmit={saveItem}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><Field label="Item name"><Input value={item.name} onChange={(event) => setItem({ ...item, name: event.target.value })} placeholder="e.g. Wheat" /></Field><Field label="SKU"><Input value={item.sku} onChange={(event) => setItem({ ...item, sku: event.target.value })} placeholder="Auto if empty" /></Field><Field label="Unit"><Select value={item.unit} onChange={(event) => setItem({ ...item, unit: event.target.value })}>{['kg', 'quintal', 'litre', 'piece', 'bag', 'box', 'ton'].map((unit) => <option key={unit}>{unit}</option>)}</Select></Field><Field label="Current stock"><Input type="number" min="0" value={item.stock} onChange={(event) => setItem({ ...item, stock: event.target.value })} placeholder="0" /></Field><Field label="Rate / unit"><Input type="number" min="0" value={item.rate} onChange={(event) => setItem({ ...item, rate: event.target.value })} placeholder="₹0" /></Field><Field label="Reorder level"><Input type="number" min="0" value={item.reorderLevel} onChange={(event) => setItem({ ...item, reorderLevel: event.target.value })} placeholder="0" /></Field></div><div className="mt-4 flex justify-end gap-2"><Button type="submit"><Plus className="h-4 w-4" />{editingId ? 'Update item' : 'Add item'}</Button>{editingId && <Button type="button" variant="ghost" onClick={() => { setEditingId(''); setItem({ name: '', sku: '', unit: 'kg', stock: '', rate: '', reorderLevel: '' }); }}>Cancel edit</Button>}</div></form></Card>}

      {(module === 'kisan-sales' || module === 'kisan-purchases') && <Card className="mb-5 p-5"><form onSubmit={saveEntry}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Field label="Party"><Select value={entry.partyId} onChange={(event) => setEntry({ ...entry, partyId: event.target.value })}><option value="">Select party</option>{data.parties.map((partyOption) => <option key={partyOption.id} value={partyOption.id}>{partyOption.name} ({partyOption.type})</option>)}</Select></Field><Field label="Item"><Select value={entry.itemId} onChange={(event) => { const selected = data.inventory.find((candidate) => candidate.id === event.target.value); setEntry({ ...entry, itemId: event.target.value, rate: selected ? String(selected.rate) : entry.rate }); }}><option value="">Select item</option>{data.inventory.map((itemOption) => <option key={itemOption.id} value={itemOption.id}>{itemOption.name} · {itemOption.stock} {itemOption.unit}</option>)}</Select></Field><Field label="Quantity"><Input type="number" min="0" step="any" value={entry.quantity} onChange={(event) => setEntry({ ...entry, quantity: event.target.value })} placeholder="0" /></Field><Field label="Rate / unit"><Input type="number" min="0" step="any" value={entry.rate} onChange={(event) => setEntry({ ...entry, rate: event.target.value })} placeholder="₹0" /></Field><Field label={module === 'kisan-sales' ? 'Amount received' : 'Amount paid'} hint="Leave blank or 0 for full due"><Input type="number" min="0" value={entry.paid} onChange={(event) => setEntry({ ...entry, paid: event.target.value })} placeholder="0" /></Field><Field label="Date"><Input type="date" value={entry.date} onChange={(event) => setEntry({ ...entry, date: event.target.value })} /></Field><Field label="Note" className="xl:col-span-2"><Input value={entry.note} onChange={(event) => setEntry({ ...entry, note: event.target.value })} placeholder="Invoice, quality, transport or other details" /></Field></div><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Calculated total: <span className="font-semibold text-white">{formatCurrency((Number(entry.quantity) || 0) * (Number(entry.rate) || 0))}</span></p><Button type="submit"><Plus className="h-4 w-4" />Record {module === 'kisan-sales' ? 'sale' : 'purchase'}</Button></div></form></Card>}

      {module === 'kisan-payments' && <Card className="mb-5 p-5"><form onSubmit={savePayment}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Field label="Payment type"><Select value={payment.kind} onChange={(event) => setPayment({ ...payment, kind: event.target.value as BusinessEntry['kind'] })}><option value="payment-in">Money received</option><option value="payment-out">Money paid</option></Select></Field><Field label="Party"><Select value={payment.partyId} onChange={(event) => setPayment({ ...payment, partyId: event.target.value })}><option value="">Select party</option>{data.parties.map((partyOption) => <option key={partyOption.id} value={partyOption.id}>{partyOption.name} · {formatCurrency(partyOption.balance)}</option>)}</Select></Field><Field label="Amount"><Input type="number" min="0" value={payment.amount} onChange={(event) => setPayment({ ...payment, amount: event.target.value })} placeholder="₹0" /></Field><Field label="Date"><Input type="date" value={payment.date} onChange={(event) => setPayment({ ...payment, date: event.target.value })} /></Field><Field label="Note"><Input value={payment.note} onChange={(event) => setPayment({ ...payment, note: event.target.value })} placeholder="UPI, cash, bank, reference" /></Field></div><div className="mt-4 flex justify-end"><Button type="submit"><Plus className="h-4 w-4" />Record payment</Button></div></form></Card>}

      {module === 'kisan-expenses' && <Card className="mb-5 p-5"><form onSubmit={saveExpense}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Field label="Category"><Input value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value })} placeholder="Transport, labour, rent…" /></Field><Field label="Amount"><Input type="number" min="0" value={expense.amount} onChange={(event) => setExpense({ ...expense, amount: event.target.value })} placeholder="₹0" /></Field><Field label="Date"><Input type="date" value={expense.date} onChange={(event) => setExpense({ ...expense, date: event.target.value })} /></Field><Field label="Note"><Input value={expense.note} onChange={(event) => setExpense({ ...expense, note: event.target.value })} placeholder="Expense details" /></Field></div><div className="mt-4 flex justify-end"><Button type="submit"><Plus className="h-4 w-4" />Add expense</Button></div></form></Card>}

      {error && <div className="mb-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-3 text-xs text-rose-200">{error}</div>}
      <Card className="overflow-hidden"><div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2"><Icon className="h-4 w-4 text-violet-300" /><h2 className="text-sm font-medium text-white">Records</h2><Badge tone="slate">{hasRows || 0}</Badge></div><div className="relative"><Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-600" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" className="h-9 pl-9 text-xs sm:w-64" /></div></div>
        {module === 'kisan-parties' && <TableShell empty={!filteredParties.length}><thead><tr><Th>Party</Th><Th>Contact</Th><Th>Type</Th><Th>Balance</Th><Th className="text-right">Actions</Th></tr></thead><tbody>{filteredParties.map((partyRow) => <tr key={partyRow.id} className="hover:bg-white/[0.02]"><Td><p className="font-medium text-slate-200">{partyRow.name}</p><p className="mt-0.5 text-[10px] text-slate-600">{partyRow.village || 'No location'}</p></Td><Td>{partyRow.phone || '—'}</Td><Td><Badge tone={partyRow.type === 'supplier' ? 'amber' : partyRow.type === 'both' ? 'violet' : 'cyan'}>{partyRow.type}</Badge></Td><Td className={partyRow.balance > 0 ? 'text-emerald-300' : partyRow.balance < 0 ? 'text-rose-300' : ''}>{formatCurrency(partyRow.balance)}<p className="mt-0.5 text-[9px] text-slate-600">{partyRow.balance > 0 ? 'Receivable' : partyRow.balance < 0 ? 'Payable' : 'Settled'}</p></Td><Td><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" onClick={() => { setEditingId(partyRow.id); setParty({ name: partyRow.name, phone: partyRow.phone, type: partyRow.type, village: partyRow.village, balance: String(partyRow.balance) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Edit3 className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" onClick={() => { if (window.confirm(`Delete ${partyRow.name} and its linked entries?`)) commit(removeParty(data, partyRow.id)); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></div></Td></tr>)}</tbody></TableShell>}
        {module === 'kisan-inventory' && <TableShell empty={!filteredInventory.length}><thead><tr><Th>Item</Th><Th>Stock</Th><Th>Rate</Th><Th>Value</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead><tbody>{filteredInventory.map((inventoryRow) => <tr key={inventoryRow.id} className="hover:bg-white/[0.02]"><Td><p className="font-medium text-slate-200">{inventoryRow.name}</p><p className="mt-0.5 text-[10px] text-slate-600">{inventoryRow.sku}</p></Td><Td>{inventoryRow.stock} {inventoryRow.unit}</Td><Td>{formatCurrency(inventoryRow.rate)}</Td><Td>{formatCurrency(inventoryRow.stock * inventoryRow.rate)}</Td><Td><Badge tone={inventoryRow.stock <= inventoryRow.reorderLevel ? 'amber' : 'green'}>{inventoryRow.stock <= inventoryRow.reorderLevel ? 'Low stock' : 'In stock'}</Badge></Td><Td><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" onClick={() => { setEditingId(inventoryRow.id); setItem({ name: inventoryRow.name, sku: inventoryRow.sku, unit: inventoryRow.unit, stock: String(inventoryRow.stock), rate: String(inventoryRow.rate), reorderLevel: String(inventoryRow.reorderLevel) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Edit3 className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" onClick={() => { if (window.confirm(`Delete ${inventoryRow.name}?`)) commit({ ...data, inventory: data.inventory.filter((candidate) => candidate.id !== inventoryRow.id) }); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></div></Td></tr>)}</tbody></TableShell>}
        {module === 'kisan-expenses' && <TableShell empty={!filteredExpenses.length}><thead><tr><Th>Date</Th><Th>Category</Th><Th>Note</Th><Th>Amount</Th><Th className="text-right">Action</Th></tr></thead><tbody>{filteredExpenses.map((expenseRow) => <tr key={expenseRow.id}><Td>{expenseRow.date}</Td><Td className="font-medium text-slate-200">{expenseRow.category}</Td><Td>{expenseRow.note || '—'}</Td><Td className="text-rose-300">{formatCurrency(expenseRow.amount)}</Td><Td className="text-right"><Button size="icon" variant="ghost" onClick={() => { if (window.confirm('Delete this expense?')) commit(removeExpense(data, expenseRow.id)); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></Td></tr>)}</tbody></TableShell>}
        {module === 'kisan-transactions' && <TableShell empty={!ledgerRows.length}><thead><tr><Th>Date</Th><Th>Type</Th><Th>Party / Category</Th><Th>Item / Note</Th><Th>Amount</Th><Th>Paid / Due</Th><Th className="text-right">Action</Th></tr></thead><tbody>{ledgerRows.map((row) => { const due = row.kind === 'sale' || row.kind === 'purchase' ? row.amount - row.paid : 0; return <tr key={`${row.source}-${row.id}`}><Td>{row.date}</Td><Td><Badge tone={row.incoming ? 'green' : 'amber'}>{row.type}</Badge></Td><Td className="font-medium text-slate-200">{row.party}</Td><Td>{row.detail}</Td><Td>{formatCurrency(row.amount)}</Td><Td>{row.kind === 'sale' || row.kind === 'purchase' ? <><span className="text-slate-300">{formatCurrency(row.paid)}</span><p className={`mt-0.5 text-[9px] ${due > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>Due {formatCurrency(due)}</p></> : '—'}</Td><Td className="text-right"><Button size="icon" variant="ghost" onClick={() => { if (window.confirm(row.source === 'entry' ? 'Delete this entry and reverse its stock/balance effect?' : 'Delete this expense?')) commit(row.source === 'entry' ? removeBusinessEntry(data, row.id) : removeExpense(data, row.id)); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></Td></tr>; })}</tbody></TableShell>}
        {['kisan-sales', 'kisan-purchases', 'kisan-payments'].includes(module) && <TableShell empty={!moduleEntries.length}><thead><tr><Th>Date</Th><Th>Type</Th><Th>Party</Th><Th>Item / Note</Th><Th>Amount</Th><Th>Paid / Due</Th><Th className="text-right">Action</Th></tr></thead><tbody>{moduleEntries.map((entryRow) => { const due = entryRow.kind === 'sale' || entryRow.kind === 'purchase' ? entryRow.amount - entryRow.paid : 0; return <tr key={entryRow.id}><Td>{entryRow.date}</Td><Td><Badge tone={entryRow.kind === 'sale' || entryRow.kind === 'payment-in' ? 'green' : 'amber'}>{entryLabel(entryRow.kind)}</Badge></Td><Td className="font-medium text-slate-200">{entryRow.partyName}</Td><Td>{entryRow.itemName ? `${entryRow.itemName} · ${entryRow.quantity}` : entryRow.note || '—'}</Td><Td>{formatCurrency(entryRow.amount)}</Td><Td>{entryRow.kind === 'sale' || entryRow.kind === 'purchase' ? <><span className="text-slate-300">{formatCurrency(entryRow.paid)}</span><p className={`mt-0.5 text-[9px] ${due > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>Due {formatCurrency(due)}</p></> : formatCurrency(entryRow.amount)}</Td><Td className="text-right"><Button size="icon" variant="ghost" onClick={() => { if (window.confirm('Delete this entry and reverse its stock/balance effect?')) commit(removeBusinessEntry(data, entryRow.id)); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></Td></tr>; })}</tbody></TableShell>}
        {!hasRows && <div className="p-5"><EmptyState icon={Icon} title={query ? 'No matching records' : 'No records yet'} description={query ? 'Try a different search term.' : 'Use the form above to create your first real record.'} /></div>}
      </Card>
      {module === 'kisan-transactions' && <div className="mt-4 flex items-center gap-2 text-[10px] text-slate-600"><IndianRupee className="h-3 w-3" />The ledger combines all entry types. Deleting a sale, purchase or payment here also reverses its stock and party-balance effect.</div>}
      {!data.parties.length && ['kisan-sales', 'kisan-purchases', 'kisan-payments'].includes(module) && <div className="mt-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-4 text-xs text-amber-200/70">Add a party first to record this transaction. <button onClick={() => onNavigate('kisan-parties')} className="ml-1 underline">Open Party Manager <ArrowRight className="inline h-3 w-3" /></button></div>}
    </div>
  );
}
