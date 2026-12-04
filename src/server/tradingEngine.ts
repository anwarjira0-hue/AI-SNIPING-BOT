import crypto from 'crypto';
import type {
  AccountSummary,
  BrokerStatus,
  MarketTicker,
  RiskSettings,
  Timeframe,
  TradeRecord,
  TradeSide,
  TradingSession,
  TradingSymbol,
} from '../shared/types.ts';
import { getLiveCandles, getLiveTicker } from './marketService.ts';
import { computeIndicators, generateAiScalpingSignal } from './scalpingEngine.ts';
import { getStore, saveStore, type StoredUser, updateUser } from './store.ts';

// Standard contract multipliers for simulated P&L calculation:
// XAUUSD: 1.00 lot = 100 troy oz -> $1 move = $100 P&L (0.01 lot = $1 per $1 move)
// BTCUSD: 1.00 lot = 1 BTC -> $1 move = $1 P&L (0.01 lot = $0.01 per $1 move)
export function calculateTradePnlUsd(
  symbol: TradingSymbol,
  side: TradeSide,
  lotSize: number,
  entryPrice: number,
  currentPrice: number
): number {
  const contractMultiplier = symbol === 'XAUUSD' ? 100 : 1;
  const diff = side === 'BUY' ? currentPrice - entryPrice : entryPrice - currentPrice;
  return Number((diff * lotSize * contractMultiplier).toFixed(2));
}

export function getCurrentTradingSession(now = new Date()): {
  label: string;
  activeTags: TradingSession[];
} {
  const hour = now.getUTCHours();
  const activeTags: TradingSession[] = ['ALL'];
  const labels: string[] = [];

  if (hour >= 0 && hour < 9) {
    activeTags.push('ASIAN');
    labels.push('Asian');
  }
  if (hour >= 7 && hour < 16) {
    activeTags.push('LONDON');
    labels.push('London');
  }
  if (hour >= 12 && hour < 21) {
    activeTags.push('NEW_YORK');
    labels.push('New York');
  }
  if (hour >= 12 && hour < 16) {
    activeTags.push('OVERLAP');
    labels.push('London/NY Overlap');
  }

  return {
    label: labels.length > 0 ? labels.join(' · ') : 'Off-Peak',
    activeTags,
  };
}

export function getBrokerStatus(user: StoredUser): BrokerStatus {
  const provider = (process.env.BROKER_PROVIDER || '').trim() || null;
  const apiKey = (process.env.BROKER_API_KEY || '').trim();
  const apiSecret = (process.env.BROKER_API_SECRET || '').trim();
  const hasServerSecrets = Boolean(provider && apiKey && apiSecret);
  const env = process.env.BROKER_ENVIRONMENT === 'live' ? 'live' : 'practice';

  // Real trading stays disabled unless a documented broker API is configured on server AND tested & explicitly authorized
  const realTradingAllowed = false;

  let blockReason =
    'Real trading is disabled. Configure documented broker API credentials on the backend server environment (never in the mobile app) and complete live adapter verification first.';
  if (hasServerSecrets && !user.userAuthorizedReal) {
    blockReason =
      'Server broker keys detected, awaiting explicit user authorization and live order-routing adapter verification.';
  } else if (hasServerSecrets && user.userAuthorizedReal) {
    blockReason =
      'Broker adapter requires verified live order-routing sandbox certification before enabling real-money execution.';
  }

  return {
    supportedBrokers: [
      {
        id: 'oanda_v20',
        name: 'OANDA v20 REST API',
        instruments: ['XAU_USD'],
        docsUrl: 'https://developer.oanda.com/rest-live-v20/introduction/',
        authMethod: 'Server-side Bearer Token',
      },
      {
        id: 'metaapi',
        name: 'MetaApi Cloud (MT4/MT5 Bridge)',
        instruments: ['XAUUSD', 'BTCUSD'],
        docsUrl: 'https://metaapi.cloud/docs/client/',
        authMethod: 'Server-side Provisioning Token',
      },
      {
        id: 'coinbase_advanced',
        name: 'Coinbase Advanced Trade API',
        instruments: ['BTC-USD'],
        docsUrl: 'https://docs.cdp.coinbase.com/advanced-trade/docs/welcome',
        authMethod: 'Server-side JWT / ECDSA Key',
      },
    ],
    configuredProvider: provider,
    hasServerSecrets,
    realTradingAllowed,
    userAuthorizedReal: user.userAuthorizedReal,
    environment: env,
    blockReason,
    securityNotes: [
      'API keys and secrets are never bundled in the Android APK or web client.',
      'All live broker requests must be signed and proxied exclusively by the backend server.',
      'Demo mode simulates trades using real market prices without risking real capital.',
      'Real trading stays locked until explicit user authorization and server adapter validation.',
    ],
  };
}

export function computeAccountSummary(
  user: StoredUser,
  tickers: Partial<Record<TradingSymbol, MarketTicker>>
): AccountSummary {
  const store = getStore();
  const userTrades = store.trades.filter((t) => t.userId === user.id);
  const openTrades = userTrades.filter((t) => t.status === 'OPEN');
  const closedTrades = userTrades.filter((t) => t.status === 'CLOSED');

  let floatingPnl = 0;
  for (const t of openTrades) {
    const ticker = tickers[t.symbol];
    if (ticker && ticker.connectionStatus === 'CONNECTED') {
      const markPrice = t.side === 'BUY' ? ticker.bid : ticker.ask;
      floatingPnl += calculateTradePnlUsd(t.symbol, t.side, t.lotSize, t.entryPrice, markPrice);
    }
  }
  floatingPnl = Number(floatingPnl.toFixed(2));

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const closedTodayPnl = closedTrades
    .filter((t) => (t.closedAt ?? '').startsWith(todayPrefix))
    .reduce((acc, t) => acc + t.pnlUsd, 0);

  const dailyPnl = Number((closedTodayPnl + floatingPnl).toFixed(2));
  const realizedTotal = closedTrades.reduce((acc, t) => acc + t.pnlUsd, 0);
  const totalProfit = Number((realizedTotal + floatingPnl).toFixed(2));
  const equity = Number((user.demoBalance + floatingPnl).toFixed(2));
  const peakEquity = Math.max(user.peakEquity, equity);
  const currentDrawdownPct =
    peakEquity > 0 ? Number((Math.max(0, (peakEquity - equity) / peakEquity) * 100).toFixed(2)) : 0;

  const winCount = closedTrades.filter((t) => t.pnlUsd > 0).length;
  const lossCount = closedTrades.filter((t) => t.pnlUsd <= 0).length;
  const winRate =
    closedTrades.length > 0 ? Number(((winCount / closedTrades.length) * 100).toFixed(1)) : 0;

  const session = getCurrentTradingSession();
  const sessionAllowed =
    user.riskSettings.sessionFilter === 'ALL' ||
    session.activeTags.includes(user.riskSettings.sessionFilter);

  return {
    mode: 'DEMO',
    realTradingEnabled: false,
    demoBalance: Number(user.demoBalance.toFixed(2)),
    startingBalance: Number(user.startingBalance.toFixed(2)),
    equity,
    floatingPnl,
    dailyPnl,
    totalProfit,
    openTradesCount: openTrades.length,
    closedTradesCount: closedTrades.length,
    winCount,
    lossCount,
    winRate,
    peakEquity: Number(peakEquity.toFixed(2)),
    currentDrawdownPct,
    activeSession: session.label,
    sessionAllowed,
  };
}

export async function executeDemoOrder(params: {
  user: StoredUser;
  symbol: TradingSymbol;
  side: TradeSide;
  lotSize: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: Timeframe;
  signalConfidence?: number;
}): Promise<{ ok: true; trade: TradeRecord } | { ok: false; error: string }> {
  const { user, symbol, side, lotSize, stopLoss, takeProfit, timeframe, signalConfidence } = params;
  const risk: RiskSettings = user.riskSettings;

  if (risk.emergencyStopActive) {
    return { ok: false, error: 'Emergency STOP is active. Clear Emergency Protection in Risk settings first.' };
  }

  if (!Number.isFinite(lotSize) || lotSize < 0.01 || lotSize > 10) {
    return { ok: false, error: 'Lot size must be between 0.01 and 10.00.' };
  }

  const ticker = await getLiveTicker(symbol);
  if (ticker.connectionStatus !== 'CONNECTED' || ticker.bid <= 0 || ticker.ask <= 0) {
    return { ok: false, error: `Live market price unavailable for ${symbol}. Trade blocked.` };
  }

  const entryPrice = side === 'BUY' ? ticker.ask : ticker.bid;

  // Never execute a trade without a valid Stop Loss on the correct side of entry
  if (!Number.isFinite(stopLoss) || stopLoss <= 0) {
    return { ok: false, error: 'Mandatory Stop Loss is required for every trade.' };
  }
  if (side === 'BUY' && stopLoss >= entryPrice) {
    return { ok: false, error: `BUY Stop Loss (${stopLoss}) must be strictly below entry (${entryPrice}).` };
  }
  if (side === 'SELL' && stopLoss <= entryPrice) {
    return { ok: false, error: `SELL Stop Loss (${stopLoss}) must be strictly above entry (${entryPrice}).` };
  }

  if (!Number.isFinite(takeProfit) || takeProfit <= 0) {
    return { ok: false, error: 'Valid Take Profit price is required.' };
  }
  if (side === 'BUY' && takeProfit <= entryPrice) {
    return { ok: false, error: `BUY Take Profit (${takeProfit}) must be above entry (${entryPrice}).` };
  }
  if (side === 'SELL' && takeProfit >= entryPrice) {
    return { ok: false, error: `SELL Take Profit (${takeProfit}) must be below entry (${entryPrice}).` };
  }

  const summary = computeAccountSummary(user, { [symbol]: ticker });

  if (!summary.sessionAllowed) {
    return {
      ok: false,
      error: `Trading session filter (${risk.sessionFilter}) blocks trades during ${summary.activeSession}.`,
    };
  }
  if (summary.openTradesCount >= risk.maxOpenTrades) {
    return { ok: false, error: `Maximum open trades limit (${risk.maxOpenTrades}) reached.` };
  }
  if (summary.dailyPnl <= -Math.abs(risk.maxDailyLossUsd)) {
    return {
      ok: false,
      error: `Max daily loss (-$${risk.maxDailyLossUsd}) reached. Emergency protection triggered.`,
    };
  }
  if (summary.dailyPnl >= Math.abs(risk.dailyProfitTargetUsd) && risk.dailyProfitTargetUsd > 0) {
    return {
      ok: false,
      error: `Daily profit target ($${risk.dailyProfitTargetUsd}) reached. Trading paused for capital protection.`,
    };
  }
  if (summary.currentDrawdownPct >= risk.maxDrawdownPct) {
    return {
      ok: false,
      error: `Maximum drawdown (${risk.maxDrawdownPct}%) reached. Trading paused.`,
    };
  }

  // Verify single-trade risk percentage against Stop Loss distance
  const slRiskUsd = Math.abs(calculateTradePnlUsd(symbol, side, lotSize, entryPrice, stopLoss));
  const maxAllowedRiskUsd = (summary.equity * risk.riskPerTradePct) / 100;
  if (summary.equity <= 0) {
    return { ok: false, error: 'Demo equity depleted. Reset demo balance in Settings.' };
  }
  if (slRiskUsd > maxAllowedRiskUsd * 2.5 && maxAllowedRiskUsd > 0) {
    return {
      ok: false,
      error: `Trade risk ($${slRiskUsd.toFixed(2)}) exceeds configured risk tolerance (${risk.riskPerTradePct}% = $${maxAllowedRiskUsd.toFixed(2)}). Reduce lot size or tighten Stop Loss.`,
    };
  }

  const trade: TradeRecord = {
    id: crypto.randomUUID(),
    userId: user.id,
    symbol,
    side,
    mode: 'DEMO',
    lotSize: Number(lotSize.toFixed(2)),
    entryPrice: Number(entryPrice.toFixed(2)),
    stopLoss: Number(stopLoss.toFixed(2)),
    takeProfit: Number(takeProfit.toFixed(2)),
    status: 'OPEN',
    pnlUsd: 0,
    openedAt: new Date().toISOString(),
    timeframe,
    signalConfidence,
  };

  const store = getStore();
  store.trades.unshift(trade);
  saveStore(store);

  return { ok: true, trade };
}

export async function closeDemoTrade(
  userId: string,
  tradeId: string,
  reason: NonNullable<TradeRecord['closeReason']> = 'MANUAL'
): Promise<{ ok: true; trade: TradeRecord } | { ok: false; error: string }> {
  const store = getStore();
  const idx = store.trades.findIndex((t) => t.id === tradeId && t.userId === userId);
  if (idx === -1) return { ok: false, error: 'Trade not found.' };

  const trade = store.trades[idx];
  if (trade.status === 'CLOSED') return { ok: false, error: 'Trade already closed.' };

  const ticker = await getLiveTicker(trade.symbol);
  if (ticker.connectionStatus !== 'CONNECTED') {
    return { ok: false, error: 'Live market price unavailable to settle trade.' };
  }

  const exitPrice = trade.side === 'BUY' ? ticker.bid : ticker.ask;
  const pnlUsd = calculateTradePnlUsd(trade.symbol, trade.side, trade.lotSize, trade.entryPrice, exitPrice);

  const closedTrade: TradeRecord = {
    ...trade,
    status: 'CLOSED',
    exitPrice: Number(exitPrice.toFixed(2)),
    pnlUsd,
    closeReason: reason,
    closedAt: new Date().toISOString(),
  };

  store.trades[idx] = closedTrade;
  saveStore(store);

  updateUser(userId, (u) => {
    const nextBalance = Math.max(0, Number((u.demoBalance + pnlUsd).toFixed(2)));
    return {
      ...u,
      demoBalance: nextBalance,
      peakEquity: Math.max(u.peakEquity, nextBalance),
    };
  });

  return { ok: true, trade: closedTrade };
}

export async function closeAllDemoTrades(
  userId: string,
  reason: 'CLOSE_ALL' | 'EMERGENCY_STOP' = 'CLOSE_ALL'
): Promise<number> {
  const store = getStore();
  const openIds = store.trades
    .filter((t) => t.userId === userId && t.status === 'OPEN')
    .map((t) => t.id);

  let closedCount = 0;
  for (const id of openIds) {
    const res = await closeDemoTrade(userId, id, reason);
    if (res.ok) closedCount++;
  }
  return closedCount;
}

let lastAutoEvalAt = 0;

export async function runEngineTick(): Promise<void> {
  const store = getStore();
  const openTrades = store.trades.filter((t) => t.status === 'OPEN');

  if (openTrades.length > 0) {
    const symbols = Array.from(new Set(openTrades.map((t) => t.symbol)));
    const tickers: Partial<Record<TradingSymbol, MarketTicker>> = {};
    for (const s of symbols) {
      tickers[s] = await getLiveTicker(s);
    }

    for (const trade of openTrades) {
      const ticker = tickers[trade.symbol];
      if (!ticker || ticker.connectionStatus !== 'CONNECTED') continue;
      const mark = trade.side === 'BUY' ? ticker.bid : ticker.ask;

      const hitSl = trade.side === 'BUY' ? mark <= trade.stopLoss : mark >= trade.stopLoss;
      const hitTp = trade.side === 'BUY' ? mark >= trade.takeProfit : mark <= trade.takeProfit;

      if (hitSl) {
        await closeDemoTrade(trade.userId, trade.id, 'STOP_LOSS');
      } else if (hitTp) {
        await closeDemoTrade(trade.userId, trade.id, 'TAKE_PROFIT');
      }
    }
  }

  // Evaluate Auto-Trading every 15 seconds for users with autoTradeEnabled = true
  const now = Date.now();
  if (now - lastAutoEvalAt < 15000) return;
  lastAutoEvalAt = now;

  const autoUsers = store.users.filter(
    (u) => u.riskSettings.autoTradeEnabled && !u.riskSettings.emergencyStopActive
  );
  for (const u of autoUsers) {
    try {
      const sym = u.riskSettings.activeSymbol;
      const tf = u.riskSettings.activeTimeframe;
      const ticker = await getLiveTicker(sym);
      if (ticker.connectionStatus !== 'CONNECTED') continue;
      const candleRes = await getLiveCandles(sym, tf);
      if (candleRes.connectionStatus !== 'CONNECTED' || candleRes.candles.length < 30) continue;

      const indicators = computeIndicators(candleRes.candles);
      const signal = generateAiScalpingSignal(sym, tf, candleRes.candles, indicators, ticker.last);

      if (
        (signal.direction === 'BUY' || signal.direction === 'SELL') &&
        signal.confidenceScore >= u.riskSettings.minAutoConfidence &&
        signal.atrFilter !== 'LOW_VOLATILITY'
      ) {
        // Avoid opening duplicate same-direction trade within 60 seconds
        const freshStore = getStore();
        const recentSame = freshStore.trades.find(
          (t) =>
            t.userId === u.id &&
            t.status === 'OPEN' &&
            t.symbol === sym &&
            t.side === signal.direction &&
            Date.now() - new Date(t.openedAt).getTime() < 60000
        );
        if (!recentSame) {
          await executeDemoOrder({
            user: u,
            symbol: sym,
            side: signal.direction,
            lotSize: u.riskSettings.defaultLotSize,
            stopLoss: signal.stopLoss,
            takeProfit: signal.takeProfit,
            timeframe: tf,
            signalConfidence: signal.confidenceScore,
          });
        }
      }
    } catch {
      // Ignore single tick failure
    }
  }
}
