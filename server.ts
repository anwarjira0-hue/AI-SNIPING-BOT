import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import type {
  RiskSettings,
  Timeframe,
  TradeSide,
  TradingSession,
  TradingSymbol,
  UserProfile,
} from './src/shared/types.ts';
import { getLiveCandles, getLiveTicker } from './src/server/marketService.ts';
import { computeIndicators, generateAiScalpingSignal } from './src/server/scalpingEngine.ts';
import {
  DEFAULT_RISK_SETTINGS,
  getStore,
  hashPassword,
  saveStore,
  signSessionToken,
  type StoredUser,
  updateUser,
  verifyPassword,
  verifySessionToken,
} from './src/server/store.ts';
import {
  calculateTradePnlUsd,
  closeAllDemoTrades,
  closeDemoTrade,
  computeAccountSummary,
  executeDemoOrder,
  getBrokerStatus,
  runEngineTick,
} from './src/server/tradingEngine.ts';

const VALID_SYMBOLS = new Set<TradingSymbol>(['XAUUSD', 'BTCUSD']);
const VALID_TIMEFRAMES = new Set<Timeframe>(['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1']);
const VALID_SESSIONS = new Set<TradingSession>(['ALL', 'LONDON', 'NEW_YORK', 'OVERLAP', 'ASIAN']);

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function toPublicProfile(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferredLanguage: user.preferredLanguage,
    soundNotifications: user.soundNotifications,
    darkTheme: user.darkTheme,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const userId = verifySessionToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.authUser = user;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Scoped CORS for mobile app / configured APP_URL without wildcard credentials
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigin = process.env.APP_URL;
    if (origin && (origin === allowedOrigin || origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1'))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Auth: Register
  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDemoBalance = Number(req.body?.startingBalance ?? 10000);

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const startingBalance =
      Number.isFinite(rawDemoBalance) && rawDemoBalance >= 500 && rawDemoBalance <= 100000
        ? Number(rawDemoBalance.toFixed(2))
        : 10000;

    const store = getStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
      preferredLanguage: req.body?.language === 'om' ? 'om' : 'en',
      soundNotifications: true,
      darkTheme: true,
      demoBalance: startingBalance,
      startingBalance,
      peakEquity: startingBalance,
      riskSettings: { ...DEFAULT_RISK_SETTINGS },
      userAuthorizedReal: false,
    };

    store.users.push(newUser);
    saveStore(store);

    const token = signSessionToken(newUser.id);
    res.status(201).json({
      token,
      user: toPublicProfile(newUser),
    });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = getStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user.id);
    res.json({
      token,
      user: toPublicProfile(user),
    });
  });

  // Auth: Forgot Password
  app.post('/api/auth/forgot-password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.email === email);
    if (!user) {
      // Do not enumerate whether account exists
      res.json({
        message: 'If an account matches this email, a 6-digit recovery code has been issued.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    updateUser(user.id, (u) => ({
      ...u,
      resetCodeHash: codeHash,
      resetCodeExpiresAt: Date.now() + 15 * 60 * 1000,
    }));

    res.json({
      message: 'Recovery code generated (valid 15 minutes).',
      previewRecoveryCode: code,
    });
  });

  // Auth: Reset Password
  app.post('/api/auth/reset-password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!email || !code || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid email, recovery code, and 8+ character password are required.' });
      return;
    }

    const store = getStore();
    const user = store.users.find((u) => u.email === email);
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetCodeExpiresAt ||
      user.resetCodeExpiresAt < Date.now() ||
      user.resetCodeHash !== codeHash
    ) {
      res.status(400).json({ error: 'Invalid or expired recovery code.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    updateUser(user.id, (u) => ({
      ...u,
      passwordHash: hash,
      passwordSalt: salt,
      resetCodeHash: undefined,
      resetCodeExpiresAt: undefined,
    }));

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toPublicProfile(req.authUser!) });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : user.name;
    const preferredLanguage = req.body?.preferredLanguage === 'om' ? 'om' : req.body?.preferredLanguage === 'en' ? 'en' : user.preferredLanguage;
    const soundNotifications =
      typeof req.body?.soundNotifications === 'boolean' ? req.body.soundNotifications : user.soundNotifications;
    const darkTheme = typeof req.body?.darkTheme === 'boolean' ? req.body.darkTheme : user.darkTheme;

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }

    const updated = updateUser(user.id, (u) => ({
      ...u,
      name,
      preferredLanguage,
      soundNotifications,
      darkTheme,
    }));

    res.json({ user: toPublicProfile(updated!) });
  });

  app.post('/api/auth/logout', requireAuth, (_req, res) => {
    res.json({ ok: true });
  });

  // Live Market Snapshot + Technical Indicators + AI Scalping Signal
  app.get('/api/market/snapshot', requireAuth, async (req: AuthedRequest, res) => {
    const rawSymbol = String(req.query.symbol ?? 'XAUUSD').toUpperCase() as TradingSymbol;
    const rawTf = String(req.query.timeframe ?? 'M5').toUpperCase() as Timeframe;

    if (!VALID_SYMBOLS.has(rawSymbol)) {
      res.status(400).json({ error: 'Unsupported symbol. Only XAUUSD and BTCUSD are allowed.' });
      return;
    }
    if (!VALID_TIMEFRAMES.has(rawTf)) {
      res.status(400).json({ error: 'Unsupported timeframe.' });
      return;
    }

    const [xauTicker, btcTicker, candleRes] = await Promise.all([
      getLiveTicker('XAUUSD'),
      getLiveTicker('BTCUSD'),
      getLiveCandles(rawSymbol, rawTf),
    ]);

    const activeTicker = rawSymbol === 'XAUUSD' ? xauTicker : btcTicker;
    const indicators = computeIndicators(candleRes.candles);
    const livePrice =
      activeTicker.connectionStatus === 'CONNECTED' && activeTicker.last > 0
        ? activeTicker.last
        : candleRes.candles.length > 0
          ? candleRes.candles[candleRes.candles.length - 1].close
          : 0;

    const signal =
      candleRes.candles.length >= 20 && livePrice > 0
        ? generateAiScalpingSignal(rawSymbol, rawTf, candleRes.candles, indicators, livePrice)
        : null;

    res.json({
      symbol: rawSymbol,
      timeframe: rawTf,
      ticker: activeTicker,
      tickers: {
        XAUUSD: xauTicker,
        BTCUSD: btcTicker,
      },
      candles: candleRes.candles,
      candleSource: candleRes.source,
      candleConnectionStatus: candleRes.connectionStatus,
      indicators,
      signal,
    });
  });

  // Trading & Account State
  app.get('/api/trading/state', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const [xauTicker, btcTicker] = await Promise.all([
      getLiveTicker('XAUUSD'),
      getLiveTicker('BTCUSD'),
    ]);
    const tickers = { XAUUSD: xauTicker, BTCUSD: btcTicker };
    const summary = computeAccountSummary(user, tickers);

    const store = getStore();
    const userTrades = store.trades.filter((t) => t.userId === user.id);
    const openTrades = userTrades
      .filter((t) => t.status === 'OPEN')
      .map((t) => {
        const ticker = tickers[t.symbol];
        const mark = ticker.connectionStatus === 'CONNECTED' ? (t.side === 'BUY' ? ticker.bid : ticker.ask) : t.entryPrice;
        const floating =
          ticker.connectionStatus === 'CONNECTED'
            ? calculateTradePnlUsd(t.symbol, t.side, t.lotSize, t.entryPrice, mark)
            : 0;
        return { ...t, pnlUsd: floating };
      });
    const closedTrades = userTrades.filter((t) => t.status === 'CLOSED').slice(0, 100);

    res.json({
      account: summary,
      openTrades,
      closedTrades,
      riskSettings: user.riskSettings,
      brokerStatus: getBrokerStatus(user),
    });
  });

  // Execute Demo Order (BUY or SELL)
  app.post('/api/trading/order', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const symbol = String(req.body?.symbol ?? '').toUpperCase() as TradingSymbol;
    const side = String(req.body?.side ?? '').toUpperCase() as TradeSide;
    const lotSize = Number(req.body?.lotSize);
    const stopLoss = Number(req.body?.stopLoss);
    const takeProfit = Number(req.body?.takeProfit);
    const timeframe = String(req.body?.timeframe ?? user.riskSettings.activeTimeframe).toUpperCase() as Timeframe;
    const signalConfidence =
      typeof req.body?.signalConfidence === 'number' ? req.body.signalConfidence : undefined;

    if (!VALID_SYMBOLS.has(symbol)) {
      res.status(400).json({ error: 'Only XAUUSD and BTCUSD are supported.' });
      return;
    }
    if (side !== 'BUY' && side !== 'SELL') {
      res.status(400).json({ error: 'Order side must be BUY or SELL.' });
      return;
    }
    if (!VALID_TIMEFRAMES.has(timeframe)) {
      res.status(400).json({ error: 'Invalid timeframe.' });
      return;
    }
    if (req.body?.accountMode === 'REAL') {
      res.status(403).json({
        error: 'Real trading is disabled until a supported broker API is securely configured and authorized on the backend.',
      });
      return;
    }

    const result = await executeDemoOrder({
      user,
      symbol,
      side,
      lotSize,
      stopLoss,
      takeProfit,
      timeframe,
      signalConfidence,
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.status(201).json({ trade: result.trade });
  });

  // Close specific open demo trade
  app.post('/api/trading/close/:id', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const tradeId = String(req.params.id ?? '');
    const result = await closeDemoTrade(user.id, tradeId, 'MANUAL');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ trade: result.trade });
  });

  // Close all open demo trades
  app.post('/api/trading/close-all', requireAuth, async (req: AuthedRequest, res) => {
    const closedCount = await closeAllDemoTrades(req.authUser!.id, 'CLOSE_ALL');
    res.json({ closedCount });
  });

  // Emergency STOP
  app.post('/api/trading/emergency-stop', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    updateUser(user.id, (u) => ({
      ...u,
      riskSettings: {
        ...u.riskSettings,
        autoTradeEnabled: false,
        emergencyStopActive: true,
      },
    }));
    const closedCount = await closeAllDemoTrades(user.id, 'EMERGENCY_STOP');
    res.json({ emergencyStopActive: true, closedCount });
  });

  // Reset Demo Wallet
  app.post('/api/trading/demo-reset', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rawAmount = Number(req.body?.startingBalance ?? 10000);
    if (!Number.isFinite(rawAmount) || rawAmount < 500 || rawAmount > 100000) {
      res.status(400).json({ error: 'Demo starting balance must be between $500 and $100,000.' });
      return;
    }

    await closeAllDemoTrades(user.id, 'CLOSE_ALL');
    const store = getStore();
    if (req.body?.clearHistory === true) {
      store.trades = store.trades.filter((t) => t.userId !== user.id);
      saveStore(store);
    }

    const updated = updateUser(user.id, (u) => ({
      ...u,
      demoBalance: Number(rawAmount.toFixed(2)),
      startingBalance: Number(rawAmount.toFixed(2)),
      peakEquity: Number(rawAmount.toFixed(2)),
      riskSettings: {
        ...u.riskSettings,
        emergencyStopActive: false,
      },
    }));

    res.json({ demoBalance: updated?.demoBalance ?? rawAmount });
  });

  // Update Risk & Auto-Trade Settings
  app.put('/api/risk', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const curr = user.riskSettings;

    const maxDailyLossUsd =
      body.maxDailyLossUsd !== undefined ? Number(body.maxDailyLossUsd) : curr.maxDailyLossUsd;
    const maxDrawdownPct =
      body.maxDrawdownPct !== undefined ? Number(body.maxDrawdownPct) : curr.maxDrawdownPct;
    const riskPerTradePct =
      body.riskPerTradePct !== undefined ? Number(body.riskPerTradePct) : curr.riskPerTradePct;
    const maxOpenTrades =
      body.maxOpenTrades !== undefined ? Number(body.maxOpenTrades) : curr.maxOpenTrades;
    const dailyProfitTargetUsd =
      body.dailyProfitTargetUsd !== undefined ? Number(body.dailyProfitTargetUsd) : curr.dailyProfitTargetUsd;
    const minAutoConfidence =
      body.minAutoConfidence !== undefined ? Number(body.minAutoConfidence) : curr.minAutoConfidence;
    const defaultLotSize =
      body.defaultLotSize !== undefined ? Number(body.defaultLotSize) : curr.defaultLotSize;
    const sessionFilter =
      body.sessionFilter !== undefined ? (String(body.sessionFilter).toUpperCase() as TradingSession) : curr.sessionFilter;
    const activeSymbol =
      body.activeSymbol !== undefined ? (String(body.activeSymbol).toUpperCase() as TradingSymbol) : curr.activeSymbol;
    const activeTimeframe =
      body.activeTimeframe !== undefined ? (String(body.activeTimeframe).toUpperCase() as Timeframe) : curr.activeTimeframe;

    if (!Number.isFinite(maxDailyLossUsd) || maxDailyLossUsd < 10 || maxDailyLossUsd > 100000) {
      res.status(400).json({ error: 'Max daily loss must be between $10 and $100,000.' });
      return;
    }
    if (!Number.isFinite(maxDrawdownPct) || maxDrawdownPct < 1 || maxDrawdownPct > 80) {
      res.status(400).json({ error: 'Max drawdown must be between 1% and 80%.' });
      return;
    }
    if (!Number.isFinite(riskPerTradePct) || riskPerTradePct < 0.1 || riskPerTradePct > 10) {
      res.status(400).json({ error: 'Risk per trade must be between 0.1% and 10%.' });
      return;
    }
    if (!Number.isInteger(maxOpenTrades) || maxOpenTrades < 1 || maxOpenTrades > 20) {
      res.status(400).json({ error: 'Max open trades must be between 1 and 20.' });
      return;
    }
    if (!Number.isFinite(dailyProfitTargetUsd) || dailyProfitTargetUsd < 0 || dailyProfitTargetUsd > 250000) {
      res.status(400).json({ error: 'Daily profit target must be between $0 and $250,000.' });
      return;
    }
    if (!Number.isFinite(defaultLotSize) || defaultLotSize < 0.01 || defaultLotSize > 10) {
      res.status(400).json({ error: 'Default lot size must be between 0.01 and 10.00.' });
      return;
    }
    if (!VALID_SESSIONS.has(sessionFilter)) {
      res.status(400).json({ error: 'Invalid trading session filter.' });
      return;
    }
    if (!VALID_SYMBOLS.has(activeSymbol) || !VALID_TIMEFRAMES.has(activeTimeframe)) {
      res.status(400).json({ error: 'Invalid symbol or timeframe.' });
      return;
    }

    const nextSettings: RiskSettings = {
      maxDailyLossUsd,
      maxDrawdownPct,
      riskPerTradePct,
      maxOpenTrades,
      dailyProfitTargetUsd,
      sessionFilter,
      emergencyStopActive:
        typeof body.emergencyStopActive === 'boolean' ? body.emergencyStopActive : curr.emergencyStopActive,
      autoTradeEnabled:
        typeof body.autoTradeEnabled === 'boolean' ? body.autoTradeEnabled : curr.autoTradeEnabled,
      minAutoConfidence: Number.isFinite(minAutoConfidence)
        ? Math.min(90, Math.max(50, Math.round(minAutoConfidence)))
        : curr.minAutoConfidence,
      defaultLotSize: Number(defaultLotSize.toFixed(2)),
      activeSymbol,
      activeTimeframe,
    };

    if (nextSettings.emergencyStopActive) {
      nextSettings.autoTradeEnabled = false;
    }

    const updated = updateUser(user.id, (u) => ({
      ...u,
      riskSettings: nextSettings,
    }));

    res.json({ riskSettings: updated!.riskSettings });
  });

  // Broker explicit authorization consent (keeps real trading locked without verified server secrets)
  app.post('/api/broker/authorize', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const authorize = req.body?.authorize === true;
    const updated = updateUser(user.id, (u) => ({
      ...u,
      userAuthorizedReal: authorize,
    }));
    res.json({ brokerStatus: getBrokerStatus(updated!) });
  });

  // Background engine loop for automatic SL/TP and Auto-Trading
  setInterval(() => {
    void runEngineTick();
  }, 4000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AI Scalping Bot server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
