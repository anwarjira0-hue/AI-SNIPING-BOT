import type {
  AccountSummary,
  AiSignal,
  BrokerStatus,
  Candle,
  IndicatorSeries,
  LanguageCode,
  MarketTicker,
  RiskSettings,
  Timeframe,
  TradeRecord,
  TradeSide,
  TradingSymbol,
  UserProfile,
} from '../shared/types.ts';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface MarketSnapshotResponse {
  symbol: TradingSymbol;
  timeframe: Timeframe;
  ticker: MarketTicker;
  tickers: Record<TradingSymbol, MarketTicker>;
  candles: Candle[];
  candleSource: string;
  candleConnectionStatus: 'CONNECTED' | 'DISCONNECTED';
  indicators: IndicatorSeries;
  signal: AiSignal | null;
}

export interface TradingStateResponse {
  account: AccountSummary;
  openTrades: TradeRecord[];
  closedTrades: TradeRecord[];
  riskSettings: RiskSettings;
  brokerStatus: BrokerStatus;
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    startingBalance: number;
    language: LanguageCode;
  }): Promise<AuthResponse> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string): Promise<{ message: string; previewRecoveryCode?: string }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(payload: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'soundNotifications' | 'darkTheme'>>): Promise<{ user: UserProfile }> {
    return request('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return request('/api/auth/logout', { method: 'POST' });
  },

  getSnapshot(symbol: TradingSymbol, timeframe: Timeframe): Promise<MarketSnapshotResponse> {
    return request(`/api/market/snapshot?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`);
  },

  getTradingState(): Promise<TradingStateResponse> {
    return request('/api/trading/state');
  },

  placeOrder(payload: {
    symbol: TradingSymbol;
    side: TradeSide;
    lotSize: number;
    stopLoss: number;
    takeProfit: number;
    timeframe: Timeframe;
    signalConfidence?: number;
    accountMode: 'DEMO' | 'REAL';
  }): Promise<{ trade: TradeRecord }> {
    return request('/api/trading/order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  closeTrade(id: string): Promise<{ trade: TradeRecord }> {
    return request(`/api/trading/close/${encodeURIComponent(id)}`, { method: 'POST' });
  },

  closeAllTrades(): Promise<{ closedCount: number }> {
    return request('/api/trading/close-all', { method: 'POST' });
  },

  emergencyStop(): Promise<{ emergencyStopActive: boolean; closedCount: number }> {
    return request('/api/trading/emergency-stop', { method: 'POST' });
  },

  resetDemo(startingBalance: number, clearHistory: boolean): Promise<{ demoBalance: number }> {
    return request('/api/trading/demo-reset', {
      method: 'POST',
      body: JSON.stringify({ startingBalance, clearHistory }),
    });
  },

  updateRisk(settings: Partial<RiskSettings>): Promise<{ riskSettings: RiskSettings }> {
    return request('/api/risk', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  authorizeBroker(authorize: boolean): Promise<{ brokerStatus: BrokerStatus }> {
    return request('/api/broker/authorize', {
      method: 'POST',
      body: JSON.stringify({ authorize }),
    });
  },
};
