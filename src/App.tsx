import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  History,
  LogOut,
  Settings,
  Shield,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen.tsx';
import { CandlestickChart } from './components/CandlestickChart.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { RiskBrokerView } from './components/RiskBrokerView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { TradeExecutionPanel } from './components/TradeExecutionPanel.tsx';
import { t } from './i18n/translations.ts';
import {
  api,
  type MarketSnapshotResponse,
  setAuthToken,
  type TradingStateResponse,
} from './services/api.ts';
import type {
  LanguageCode,
  RiskSettings,
  Timeframe,
  TradeSide,
  TradingSymbol,
  UserProfile,
} from './shared/types.ts';
import { playTradeTone } from './utils/sound.ts';

type AppTab = 'terminal' | 'history' | 'risk' | 'settings';

const TIMEFRAMES: Timeframe[] = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [activeTab, setActiveTab] = useState<AppTab>('terminal');

  const [symbol, setSymbol] = useState<TradingSymbol>('XAUUSD');
  const [timeframe, setTimeframe] = useState<Timeframe>('M5');
  const [snapshot, setSnapshot] = useState<MarketSnapshotResponse | null>(null);
  const [tradingState, setTradingState] = useState<TradingStateResponse | null>(null);

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setBanner({ kind, text });
    window.setTimeout(() => {
      setBanner((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) return;
    try {
      const [snap, state] = await Promise.all([
        api.getSnapshot(symbol, timeframe),
        api.getTradingState(),
      ]);
      setSnapshot(snap);
      setTradingState(state);
    } catch (err) {
      if (err instanceof Error && err.message.includes('session')) {
        setAuthToken(null);
        setUser(null);
      }
    }
  }, [symbol, timeframe, user]);

  useEffect(() => {
    if (!user) return;
    void refreshData();
    const timer = window.setInterval(() => {
      void refreshData();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [refreshData, user]);

  function handleAuthenticated(loggedInUser: UserProfile) {
    setUser(loggedInUser);
    setLanguage(loggedInUser.preferredLanguage);
    setActiveTab('terminal');
  }

  async function handleSymbolChange(nextSym: TradingSymbol) {
    setSymbol(nextSym);
    if (user) {
      try {
        await api.updateRisk({ activeSymbol: nextSym });
      } catch {
        // Non-blocking sync
      }
    }
  }

  async function handleTimeframeChange(nextTf: Timeframe) {
    setTimeframe(nextTf);
    if (user) {
      try {
        await api.updateRisk({ activeTimeframe: nextTf });
      } catch {
        // Non-blocking sync
      }
    }
  }

  async function handleExecuteOrder(params: {
    side: TradeSide;
    lotSize: number;
    stopLoss: number;
    takeProfit: number;
  }) {
    setBusy(true);
    try {
      const res = await api.placeOrder({
        symbol,
        side: params.side,
        lotSize: params.lotSize,
        stopLoss: params.stopLoss,
        takeProfit: params.takeProfit,
        timeframe,
        signalConfidence: snapshot?.signal?.confidenceScore,
        accountMode: 'DEMO',
      });
      playTradeTone(params.side === 'BUY' ? 'buy' : 'sell', user?.soundNotifications ?? true);
      showToast(
        'ok',
        `Demo ${res.trade.side} ${res.trade.symbol} (${res.trade.lotSize.toFixed(2)}) opened @ ${res.trade.entryPrice.toFixed(2)}`
      );
      await refreshData();
    } catch (err) {
      playTradeTone('alert', user?.soundNotifications ?? true);
      showToast('err', err instanceof Error ? err.message : 'Order rejected.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAutoTrade(enabled: boolean) {
    setBusy(true);
    try {
      await api.updateRisk({
        autoTradeEnabled: enabled,
        activeSymbol: symbol,
        activeTimeframe: timeframe,
      });
      showToast('ok', enabled ? 'Auto Trading enabled (Demo mode).' : 'Auto Trading paused.');
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not update Auto Trading.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseTrade(id: string) {
    setBusy(true);
    try {
      const res = await api.closeTrade(id);
      playTradeTone('close', user?.soundNotifications ?? true);
      showToast(
        'ok',
        `Closed ${res.trade.symbol} (${res.trade.pnlUsd >= 0 ? '+' : ''}$${res.trade.pnlUsd.toFixed(2)})`
      );
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to close trade.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseAll() {
    setBusy(true);
    try {
      const res = await api.closeAllTrades();
      playTradeTone('close', user?.soundNotifications ?? true);
      showToast('ok', `Closed ${res.closedCount} open demo position(s).`);
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to close all trades.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmergencyStop() {
    setBusy(true);
    try {
      const res = await api.emergencyStop();
      playTradeTone('alert', user?.soundNotifications ?? true);
      showToast(
        'err',
        `Emergency STOP engaged. Auto Trading disabled and ${res.closedCount} trade(s) closed.`
      );
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Emergency stop failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRisk(next: Partial<RiskSettings>) {
    setBusy(true);
    try {
      await api.updateRisk(next);
      showToast('ok', 'Risk parameters updated.');
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save risk rules.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo(amount: number, clearHistory: boolean) {
    setBusy(true);
    try {
      const res = await api.resetDemo(amount, clearHistory);
      showToast('ok', `Demo balance reset to $${res.demoBalance.toFixed(2)}.`);
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Demo reset failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAuthorizeBroker(authorize: boolean) {
    setBusy(true);
    try {
      await api.authorizeBroker(authorize);
      showToast(
        'ok',
        authorize
          ? 'User consent recorded. Real trading remains locked until server broker API is verified.'
          : 'Real trading authorization revoked.'
      );
      await refreshData();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Authorization update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateProfile(
    patch: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'soundNotifications' | 'darkTheme'>>
  ) {
    setBusy(true);
    try {
      const res = await api.updateProfile(patch);
      setUser(res.user);
      setLanguage(res.user.preferredLanguage);
      showToast('ok', 'Settings saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await api.logout();
    } catch {
      // Proceed with local sign-out
    } finally {
      setAuthToken(null);
      setUser(null);
      setSnapshot(null);
      setTradingState(null);
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <AuthScreen
        language={language}
        onLanguageChange={setLanguage}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const account = tradingState?.account;
  const openTrades = tradingState?.openTrades ?? [];
  const closedTrades = tradingState?.closedTrades ?? [];
  const riskSettings = tradingState?.riskSettings;
  const brokerStatus = tradingState?.brokerStatus;
  const activeTicker = snapshot?.ticker ?? null;
  const isConnected = activeTicker?.connectionStatus === 'CONNECTED';
  const bgClass = user.darkTheme ? 'bg-[#070709]' : 'bg-[#0E1015]';

  return (
    <div className={`min-h-screen ${bgClass} text-[#F5F2EA] pb-20 lg:pb-8`}>
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#090A0D]/95 backdrop-blur-md border-b border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F3D882] whitespace-nowrap shrink-0">
            {t(language, 'appName')}
          </span>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {(
              [
                ['terminal', t(language, 'terminal')],
                ['history', t(language, 'history')],
                ['risk', t(language, 'riskBroker')],
                ['settings', t(language, 'settings')],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabId
                    ? 'text-[#F3D882] border-b border-[#D4AF37]'
                    : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#D4AF37]/30 text-xs font-medium text-[#F3D882] hover:bg-[#D4AF37]/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(language, 'logout')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 space-y-4">
        {banner && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm border ${
              banner.kind === 'ok'
                ? 'bg-[#111216] border-[#D4AF37]/40 text-[#F3D882]'
                : 'bg-red-950/50 border-red-500/40 text-red-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Top Dashboard KPIs (Visible across Terminal & History) */}
        {account && (
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'balance')}</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold text-[#F5F2EA] tabular-nums">
                ${account.demoBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'equity')}</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold text-[#F3D882] tabular-nums">
                ${account.equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'dailyPnl')}</div>
              <div
                className={`mt-0.5 font-mono text-sm sm:text-base font-semibold tabular-nums ${
                  account.dailyPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {account.dailyPnl >= 0 ? '+' : ''}${account.dailyPnl.toFixed(2)}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'totalProfit')}</div>
              <div
                className={`mt-0.5 font-mono text-sm sm:text-base font-semibold tabular-nums ${
                  account.totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {account.totalProfit >= 0 ? '+' : ''}${account.totalProfit.toFixed(2)}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'openTrades')}</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold text-[#F5F2EA] tabular-nums">
                {account.openTradesCount}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'winRate')}</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold text-[#F5F2EA] tabular-nums">
                {account.winRate.toFixed(1)}%
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'marketStatus')}</div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[#F3D882] truncate">
                {activeTicker?.marketStatus ?? 'OPEN'}
              </div>
            </div>

            <div className="bg-[#111216] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-[#9CA3AF]">{t(language, 'connectionStatus')}</div>
              <div
                className={`mt-0.5 font-mono text-xs sm:text-sm font-semibold flex items-center gap-1.5 ${
                  isConnected ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {isConnected ? <Wifi className="w-3.5 h-3.5 shrink-0" /> : <WifiOff className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{isConnected ? t(language, 'connected') : t(language, 'disconnected')}</span>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'terminal' && (
          <div className="space-y-4">
            {/* Market Switcher (ONLY XAUUSD & BTCUSD) + Live Price Display + Timeframes */}
            <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                {(
                  [
                    { id: 'XAUUSD', label: 'XAUUSD · Gold' },
                    { id: 'BTCUSD', label: 'BTCUSD · Bitcoin' },
                  ] as const
                ).map((item) => {
                  const tickerItem = snapshot?.tickers?.[item.id];
                  const isActive = symbol === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleSymbolChange(item.id)}
                      className={`min-h-[46px] px-4 py-2 rounded-xl border text-left transition-colors ${
                        isActive
                          ? 'bg-[#D4AF37] text-[#070709] border-[#F3D882]'
                          : 'bg-[#090A0D] text-[#F5F2EA] border-white/10 hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <div className="text-xs font-semibold whitespace-nowrap">{item.label}</div>
                      <div
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? 'text-[#070709]' : 'text-[#F3D882]'
                        }`}
                      >
                        {tickerItem && tickerItem.connectionStatus === 'CONNECTED'
                          ? `$${tickerItem.last.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : 'Offline'}
                      </div>
                    </button>
                  );
                })}

                {activeTicker && activeTicker.connectionStatus === 'CONNECTED' && (
                  <div className="px-2 text-xs font-mono tabular-nums space-y-0.5">
                    <div className="text-[#F5F2EA]">
                      Bid {activeTicker.bid.toFixed(2)} · Ask {activeTicker.ask.toFixed(2)}
                    </div>
                    <div className="text-[#9CA3AF]">
                      Spread {activeTicker.spread.toFixed(2)}
                      {activeTicker.change24hPct !== null && (
                        <span className={activeTicker.change24hPct >= 0 ? ' text-emerald-400' : ' text-red-400'}>
                          {' '}
                          · {activeTicker.change24hPct >= 0 ? '+' : ''}
                          {activeTicker.change24hPct.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Timeframes M1 - D1 */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090A0D] border border-white/10 overflow-x-auto">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => void handleTimeframeChange(tf)}
                    className={`min-h-[38px] min-w-[40px] px-2.5 rounded-lg font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      timeframe === tf
                        ? 'bg-[#D4AF37] text-[#070709]'
                        : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </section>

            {/* Chart + AI Signal & Execution Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 space-y-4">
                <CandlestickChart
                  symbol={symbol}
                  timeframe={timeframe}
                  candles={snapshot?.candles ?? []}
                  indicators={snapshot?.indicators ?? null}
                  signal={snapshot?.signal ?? null}
                  openTrades={openTrades}
                  connectionStatus={snapshot?.candleConnectionStatus ?? 'DISCONNECTED'}
                  sourceLabel={snapshot?.candleSource ?? 'Connecting...'}
                />

                {/* Quick Open Positions Strip below Chart */}
                <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-display text-sm font-semibold text-[#F5F2EA]">
                      {t(language, 'openTrades')} ({openTrades.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="text-xs text-[#D4AF37] hover:underline"
                    >
                      View full history
                    </button>
                  </div>

                  {openTrades.length === 0 ? (
                    <div className="text-xs text-[#9CA3AF] py-2">{t(language, 'noOpenTrades')}</div>
                  ) : (
                    <div className="divide-y divide-white/8">
                      {openTrades.map((tr) => (
                        <div key={tr.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="font-mono tabular-nums">
                            <span className={tr.side === 'BUY' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                              {tr.side}
                            </span>{' '}
                            <span className="text-[#F5F2EA]">{tr.symbol}</span> · {tr.lotSize.toFixed(2)} lot @{' '}
                            {tr.entryPrice.toFixed(2)} · SL {tr.stopLoss.toFixed(2)} · TP {tr.takeProfit.toFixed(2)}
                          </div>
                          <div className="flex items-center gap-3 ml-auto">
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                tr.pnlUsd >= 0 ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {tr.pnlUsd >= 0 ? '+' : ''}${tr.pnlUsd.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleCloseTrade(tr.id)}
                              className="px-2.5 py-1 rounded-md border border-[#D4AF37]/30 text-[#F3D882] hover:bg-[#D4AF37]/10"
                            >
                              {t(language, 'closeTrade')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-4">
                {riskSettings && (
                  <TradeExecutionPanel
                    language={language}
                    symbol={symbol}
                    timeframe={timeframe}
                    ticker={activeTicker}
                    signal={snapshot?.signal ?? null}
                    riskSettings={riskSettings}
                    openTradesCount={openTrades.length}
                    busy={busy}
                    onExecuteOrder={handleExecuteOrder}
                    onToggleAutoTrade={handleToggleAutoTrade}
                    onCloseAll={handleCloseAll}
                    onEmergencyStop={handleEmergencyStop}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && account && (
          <HistoryView
            language={language}
            account={account}
            openTrades={openTrades}
            closedTrades={closedTrades}
            onCloseTrade={handleCloseTrade}
            busy={busy}
          />
        )}

        {activeTab === 'risk' && account && riskSettings && brokerStatus && (
          <RiskBrokerView
            language={language}
            account={account}
            riskSettings={riskSettings}
            brokerStatus={brokerStatus}
            busy={busy}
            onSaveRisk={handleSaveRisk}
            onResetDemo={handleResetDemo}
            onAuthorizeBroker={handleAuthorizeBroker}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            user={user}
            language={language}
            busy={busy}
            onUpdateProfile={handleUpdateProfile}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (<= 15% height, >= 44px touch targets for Samsung S9) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#090A0D]/95 backdrop-blur-md border-t border-[#D4AF37]/20 grid grid-cols-4 h-16">
        {(
          [
            { id: 'terminal', label: t(language, 'terminal'), Icon: BarChart3 },
            { id: 'history', label: t(language, 'history'), Icon: History },
            { id: 'risk', label: t(language, 'riskBroker'), Icon: Shield },
            { id: 'settings', label: t(language, 'settings'), Icon: Settings },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-[#F3D882]' : 'text-[#9CA3AF]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-[80px]">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
