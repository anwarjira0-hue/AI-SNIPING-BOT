import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { LanguageCode, RiskSettings, TradeRecord } from '../shared/types.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  preferredLanguage: LanguageCode;
  soundNotifications: boolean;
  darkTheme: boolean;
  demoBalance: number;
  startingBalance: number;
  peakEquity: number;
  riskSettings: RiskSettings;
  userAuthorizedReal: boolean;
  resetCodeHash?: string;
  resetCodeExpiresAt?: number;
}

export interface StoreData {
  users: StoredUser[];
  trades: TradeRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export const DEFAULT_RISK_SETTINGS: RiskSettings = {
  maxDailyLossUsd: 500,
  maxDrawdownPct: 10,
  riskPerTradePct: 1.0,
  maxOpenTrades: 3,
  dailyProfitTargetUsd: 1000,
  sessionFilter: 'ALL',
  emergencyStopActive: false,
  autoTradeEnabled: false,
  minAutoConfidence: 65,
  defaultLotSize: 0.05,
  activeSymbol: 'XAUUSD',
  activeTimeframe: 'M5',
};

let memoryStore: StoreData = {
  users: [],
  trades: [],
};

function ensureLoaded(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreData;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.trades)) {
        memoryStore = parsed;
      }
    } catch {
      // Keep current memoryStore if corrupt
    }
  }
  return memoryStore;
}

export function getStore(): StoreData {
  return ensureLoaded();
}

export function saveStore(next: StoreData): void {
  memoryStore = next;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SESSION_SIGNING_KEY = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      jti: crypto.randomUUID(),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

export function updateUser(userId: string, updater: (u: StoredUser) => StoredUser): StoredUser | null {
  const store = getStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const updated = updater(store.users[idx]);
  store.users[idx] = updated;
  saveStore(store);
  return updated;
}
