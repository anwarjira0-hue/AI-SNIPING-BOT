export type TradingSymbol = 'XAUUSD' | 'BTCUSD';

export type Timeframe = 'M1' | 'M5' | 'M15' | 'M30' | 'H1' | 'H4' | 'D1';

export type TradeSide = 'BUY' | 'SELL';

export type SignalDirection = 'BUY' | 'SELL' | 'NEUTRAL';

export type TradingSession = 'ALL' | 'LONDON' | 'NEW_YORK' | 'OVERLAP' | 'ASIAN';

export type LanguageCode = 'en' | 'om';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  preferredLanguage: LanguageCode;
  soundNotifications: boolean;
  darkTheme: boolean;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketTicker {
  symbol: TradingSymbol;
  bid: number;
  ask: number;
  last: number;
  spread: number;
  change24hPct: number | null;
  high24h: number | null;
  low24h: number | null;
  source: string;
  marketStatus: 'OPEN' | 'WEEKEND_PROXY' | 'UNAVAILABLE';
  connectionStatus: 'CONNECTED' | 'DISCONNECTED';
  updatedAt: string;
  errorMessage?: string;
}

export interface IndicatorSeries {
  ema9: Array<number | null>;
  ema21: Array<number | null>;
  ema50: Array<number | null>;
  rsi14: Array<number | null>;
  macdLine: Array<number | null>;
  macdSignal: Array<number | null>;
  macdHist: Array<number | null>;
  atr14: Array<number | null>;
}

export interface AiSignal {
  symbol: TradingSymbol;
  timeframe: Timeframe;
  direction: SignalDirection;
  trend: 'BULLISH' | 'BEARISH' | 'RANGING';
  supportLevels: number[];
  resistanceLevels: number[];
  candlestickPattern: string;
  rsi: number;
  macd: {
    line: number;
    signal: number;
    histogram: number;
  };
  ema9: number;
  ema21: number;
  ema50: number;
  atr: number;
  atrFilter: 'LOW_VOLATILITY' | 'OPTIMAL' | 'HIGH_VOLATILITY';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  riskRewardRatio: number;
  confidenceScore: number;
  reasons: string[];
  disclaimer: string;
  generatedAt: string;
}

export interface TradeRecord {
  id: string;
  userId: string;
  symbol: TradingSymbol;
  side: TradeSide;
  mode: 'DEMO';
  lotSize: number;
  entryPrice: number;
  exitPrice?: number;
  stopLoss: number;
  takeProfit: number;
  status: 'OPEN' | 'CLOSED';
  closeReason?: 'MANUAL' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'CLOSE_ALL' | 'EMERGENCY_STOP';
  pnlUsd: number;
  openedAt: string;
  closedAt?: string;
  timeframe: Timeframe;
  signalConfidence?: number;
}

export interface RiskSettings {
  maxDailyLossUsd: number;
  maxDrawdownPct: number;
  riskPerTradePct: number;
  maxOpenTrades: number;
  dailyProfitTargetUsd: number;
  sessionFilter: TradingSession;
  emergencyStopActive: boolean;
  autoTradeEnabled: boolean;
  minAutoConfidence: number;
  defaultLotSize: number;
  activeSymbol: TradingSymbol;
  activeTimeframe: Timeframe;
}

export interface AccountSummary {
  mode: 'DEMO';
  realTradingEnabled: boolean;
  demoBalance: number;
  startingBalance: number;
  equity: number;
  floatingPnl: number;
  dailyPnl: number;
  totalProfit: number;
  openTradesCount: number;
  closedTradesCount: number;
  winCount: number;
  lossCount: number;
  winRate: number;
  peakEquity: number;
  currentDrawdownPct: number;
  activeSession: string;
  sessionAllowed: boolean;
}

export interface SupportedBrokerInfo {
  id: string;
  name: string;
  instruments: string[];
  docsUrl: string;
  authMethod: string;
}

export interface BrokerStatus {
  supportedBrokers: SupportedBrokerInfo[];
  configuredProvider: string | null;
  hasServerSecrets: boolean;
  realTradingAllowed: boolean;
  userAuthorizedReal: boolean;
  environment: 'practice' | 'live';
  blockReason: string;
  securityNotes: string[];
}
