import type { BusinessData, BusinessEntry, Expense, InventoryItem, Party } from '../types/lifegen';
import { loadStored, saveStored } from '../utils/storage';

export const BUSINESS_KEY = 'lifegen_business_v1';

export const EMPTY_BUSINESS_DATA: BusinessData = {
  parties: [],
  inventory: [],
  entries: [],
  expenses: [],
};

export function loadBusinessData(): BusinessData {
  const data = loadStored<BusinessData>(BUSINESS_KEY, EMPTY_BUSINESS_DATA);
  return {
    parties: Array.isArray(data.parties) ? data.parties : [],
    inventory: Array.isArray(data.inventory) ? data.inventory : [],
    entries: Array.isArray(data.entries) ? data.entries : [],
    expenses: Array.isArray(data.expenses) ? data.expenses : [],
  };
}

export function saveBusinessData(data: BusinessData): void {
  saveStored(BUSINESS_KEY, data);
}

export function businessTotals(data: BusinessData) {
  const sales = data.entries.filter((entry) => entry.kind === 'sale').reduce((sum, entry) => sum + entry.amount, 0);
  const purchases = data.entries.filter((entry) => entry.kind === 'purchase').reduce((sum, entry) => sum + entry.amount, 0);
  const expenses = data.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const received = data.entries.filter((entry) => entry.kind === 'payment-in').reduce((sum, entry) => sum + entry.amount, 0);
  const paid = data.entries.filter((entry) => entry.kind === 'payment-out').reduce((sum, entry) => sum + entry.amount, 0);
  const receivables = data.parties.reduce((sum, party) => sum + Math.max(0, party.balance), 0);
  const payables = data.parties.reduce((sum, party) => sum + Math.abs(Math.min(0, party.balance)), 0);
  const inventoryValue = data.inventory.reduce((sum, item) => sum + item.stock * item.rate, 0);
  return {
    sales,
    purchases,
    expenses,
    received,
    paid,
    receivables,
    payables,
    inventoryValue,
    net: sales + received - purchases - expenses - paid,
    lowStock: data.inventory.filter((item) => item.stock <= item.reorderLevel),
  };
}

export function addParty(data: BusinessData, party: Party): BusinessData {
  return { ...data, parties: [party, ...data.parties] };
}

export function removeParty(data: BusinessData, id: string): BusinessData {
  let next = data;
  data.entries.filter((entry) => entry.partyId === id).forEach((entry) => {
    next = updateStockForEntry(next, entry, true);
  });
  return {
    ...next,
    parties: next.parties.filter((party) => party.id !== id),
    entries: next.entries.filter((entry) => entry.partyId !== id),
  };
}

export function addInventoryItem(data: BusinessData, item: InventoryItem): BusinessData {
  return { ...data, inventory: [item, ...data.inventory] };
}

export function updateStockForEntry(data: BusinessData, entry: BusinessEntry, reverse = false): BusinessData {
  if (!entry.itemId || !entry.quantity) return data;
  const direction = entry.kind === 'sale' ? -1 : entry.kind === 'purchase' ? 1 : 0;
  if (!direction) return data;
  const delta = direction * entry.quantity * (reverse ? -1 : 1);
  return {
    ...data,
    inventory: data.inventory.map((item) =>
      item.id === entry.itemId ? { ...item, stock: Math.max(0, item.stock + delta) } : item,
    ),
  };
}

export function updatePartyForEntry(data: BusinessData, entry: BusinessEntry, reverse = false): BusinessData {
  if (!entry.partyId) return data;
  let delta = 0;
  if (entry.kind === 'sale') delta = entry.amount - entry.paid;
  if (entry.kind === 'purchase') delta = -(entry.amount - entry.paid);
  if (entry.kind === 'payment-in') delta = -entry.amount;
  if (entry.kind === 'payment-out') delta = entry.amount;
  if (reverse) delta *= -1;
  return {
    ...data,
    parties: data.parties.map((party) =>
      party.id === entry.partyId ? { ...party, balance: Number((party.balance + delta).toFixed(2)) } : party,
    ),
  };
}

export function addBusinessEntry(data: BusinessData, entry: BusinessEntry): BusinessData {
  const withEntry = { ...data, entries: [entry, ...data.entries] };
  return updatePartyForEntry(updateStockForEntry(withEntry, entry), entry);
}

export function removeBusinessEntry(data: BusinessData, id: string): BusinessData {
  const entry = data.entries.find((candidate) => candidate.id === id);
  if (!entry) return data;
  const withoutEntry = { ...data, entries: data.entries.filter((candidate) => candidate.id !== id) };
  return updatePartyForEntry(updateStockForEntry(withoutEntry, entry, true), entry, true);
}

export function addExpense(data: BusinessData, expense: Expense): BusinessData {
  return { ...data, expenses: [expense, ...data.expenses] };
}

export function removeExpense(data: BusinessData, id: string): BusinessData {
  return { ...data, expenses: data.expenses.filter((expense) => expense.id !== id) };
}

export function rowsToCsv(rows: Array<Record<string, string | number>>): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n');
}