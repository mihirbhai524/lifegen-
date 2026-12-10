export type NavView =
  | 'home'
  | 'chat'
  | 'team-mode'
  | 'self-test-lab'
  | 'world-simulator'
  | 'models'
  | 'ai-coding'
  | 'study-assistant'
  | 'business-advisor'
  | 'document-reader'
  | 'ai-translator'
  | 'research-assistant'
  | 'daily-planner'
  | 'settings'
  | 'history'
  | 'admin'
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'owner-setup'
  | 'admin-login'
  | 'business-dashboard'
  | 'kisan-parties'
  | 'kisan-transactions'
  | 'kisan-inventory'
  | 'kisan-sales'
  | 'kisan-purchases'
  | 'kisan-payments'
  | 'kisan-expenses';

export type ModelId = 'lifegen-core' | 'gemini-flash' | 'gemini-pro' | 'openrouter-auto';
export type ChatLanguage = 'auto' | 'en' | 'hi' | 'hinglish';
export type ApiProvider = 'auto' | 'gemini' | 'openrouter' | 'custom' | 'free';

export type UserRole = 'USER' | 'OWNER_ADMIN';

/**
 * Client-side AI preferences. API keys are NEVER stored in the browser — they
 * are managed exclusively by the OWNER_ADMIN on the server.
 */
export interface ApiSettings {
  customMemory: string;
  temperature: number;
}

export interface Citation {
  title: string;
  url?: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  modelId?: ModelId;
  sourceBadge?: string;
  citations?: Citation[];
  planSteps?: string[];
  attachmentName?: string;
}

export interface DailyTask {
  id: string;
  title: string;
  time: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
}

export interface HistoryEntry {
  id: string;
  title: string;
  tool: string;
  toolLabel: string;
  modelName: string;
  preview: string;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
  role: UserRole;
  createdAt?: string;
}

export type AIMode = 'gemini' | 'openrouter' | 'custom' | 'free';

export interface AIStatus {
  mode: AIMode;
  configured: boolean;
  providers: Array<{ provider: string; configured: boolean; maskSuffix: string | null }>;
  role: UserRole;
}

export interface ProviderStatus {
  provider: string;
  configured: boolean;
  label?: string;
  detail?: string;
}

export interface AIModel {
  id: ModelId;
  name: string;
  provider: string;
  description: string;
  badge: string;
  speed: string;
  context: string;
  capabilities: string[];
  gradient: string;
}

export interface Party {
  id: string;
  name: string;
  phone: string;
  type: 'customer' | 'supplier' | 'both';
  village: string;
  balance: number;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  stock: number;
  rate: number;
  reorderLevel: number;
  createdAt: string;
}

export type EntryKind = 'sale' | 'purchase' | 'payment-in' | 'payment-out';

export interface BusinessEntry {
  id: string;
  kind: EntryKind;
  partyId: string;
  partyName: string;
  itemId?: string;
  itemName?: string;
  quantity: number;
  rate: number;
  amount: number;
  paid: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface BusinessData {
  parties: Party[];
  inventory: InventoryItem[];
  entries: BusinessEntry[];
  expenses: Expense[];
}

export interface Shop {
  id: string;
  name: string;
  role: 'owner' | 'member';
  createdAt: string;
}

export interface ShopMember {
  userId: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export type BusinessModule =
  | 'kisan-parties'
  | 'kisan-transactions'
  | 'kisan-inventory'
  | 'kisan-sales'
  | 'kisan-purchases'
  | 'kisan-payments'
  | 'kisan-expenses';