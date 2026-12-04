import React, { useEffect, useState } from 'react';
import { AlertOctagon, Bot, Lock, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { t } from '../i18n/translations.ts';
import type {
  AiSignal,
  LanguageCode,
  MarketTicker,
  RiskSettings,
  Timeframe,
  TradeSide,
  TradingSymbol,
} from '../shared/types.ts';

const PRESET_LOTS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0];

interface TradeExecutionPanelProps {
  language: LanguageCode;
  symbol: TradingSymbol;
  timeframe: Timeframe;
  ticker: MarketTicker | null;
  signal: AiSignal | null;
  riskSettings: RiskSettings;
  openTradesCount: number;
  busy: boolean;
  onExecuteOrder: (params: {
    side: TradeSide;
    lotSize: number;
    stopLoss: number;
    takeProfit: number;
  }) => Promise<void>;
  onToggleAutoTrade: (enabled: boolean) => Promise<void>;
  onCloseAll: () => Promise<void>;
  onEmergencyStop: () => Promise<void>;
}

export const TradeExecutionPanel: React.FC<TradeExecutionPanelProps> = ({
  language,
  symbol,
  ticker,
  signal,
  riskSettings,
  openTradesCount,
  busy,
  onExecuteOrder,
  onToggleAutoTrade,
  onCloseAll,
  onEmergencyStop,
}) => {
  const [accountMode, setAccountMode] = useState<'DEMO' | 'REAL'>('DEMO');
  const [lotSize, setLotSize] = useState<number>(riskSettings.defaultLotSize || 0.05);
  const [customLotInput, setCustomLotInput] = useState<string>(String(riskSettings.defaultLotSize || 0.05));
  const [slInput, setSlInput] = useState<string>('');
  const [tpInput, setTpInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setLotSize(riskSettings.defaultLotSize || 0.05);
    setCustomLotInput(String(riskSettings.defaultLotSize || 0.05));
  }, [riskSettings.defaultLotSize]);

  // Sync suggested SL/TP whenever symbol changes or inputs are empty
  useEffect(() => {
    if (signal && signal.symbol === symbol) {
      setSlInput(signal.stopLoss.toFixed(2));
      setTpInput(signal.takeProfit.toFixed(2));
    }
  }, [symbol, signal?.symbol]);

  function applySignalLevels(side: TradeSide) {
    if (!ticker || ticker.connectionStatus !== 'CONNECTED') return;
    const entry = side === 'BUY' ? ticker.ask : ticker.bid;
    const dist = Math.max(signal?.atr ? signal.atr * 1.5 : symbol === 'XAUUSD' ? 2.2 : 120, symbol === 'XAUUSD' ? 1.5 : 80);
    const sl = side === 'BUY' ? entry - dist : entry + dist;
    const tp = side === 'BUY' ? entry + dist * 2 : entry - dist * 2;
    setSlInput(sl.toFixed(2));
    setTpInput(tp.toFixed(2));
  }

  async function submitSide(side: TradeSide) {
    setFormError(null);
    if (accountMode === 'REAL') {
      setFormError(t(language, 'realLockedNote'));
      return;
    }
    if (!ticker || ticker.connectionStatus !== 'CONNECTED') {
      setFormError('Live market feed must be connected before executing an order.');
      return;
    }
    const entry = side === 'BUY' ? ticker.ask : ticker.bid;
    let sl = Number(slInput);
    let tp = Number(tpInput);

    // Ensure valid side-aligned SL & TP if user switched direction without editing
    const defaultDist = Math.max(signal?.atr ? signal.atr * 1.5 : symbol === 'XAUUSD' ? 2.2 : 120, symbol === 'XAUUSD' ? 1.5 : 80);
    if (!Number.isFinite(sl) || sl <= 0 || (side === 'BUY' && sl >= entry) || (side === 'SELL' && sl <= entry)) {
      sl = side === 'BUY' ? Number((entry - defaultDist).toFixed(2)) : Number((entry + defaultDist).toFixed(2));
      setSlInput(sl.toFixed(2));
    }
    if (!Number.isFinite(tp) || tp <= 0 || (side === 'BUY' && tp <= entry) || (side === 'SELL' && tp >= entry)) {
      tp = side === 'BUY' ? Number((entry + defaultDist * 2).toFixed(2)) : Number((entry - defaultDist * 2).toFixed(2));
      setTpInput(tp.toFixed(2));
    }

    if (!Number.isFinite(lotSize) || lotSize < 0.01 || lotSize > 10) {
      setFormError('Lot size must be between 0.01 and 10.00.');
      return;
    }

    await onExecuteOrder({
      side,
      lotSize,
      stopLoss: sl,
      takeProfit: tp,
    });
  }

  const signalColor =
    signal?.direction === 'BUY'
      ? 'text-emerald-400'
      : signal?.direction === 'SELL'
        ? 'text-red-400'
        : 'text-[#F3D882]';

  return (
    <div className="space-y-4">
      {/* AI Scalping Engine Card */}
      <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[#D4AF37]">{t(language, 'aiSignal')}</div>
            <div className={`mt-1 font-display text-2xl font-bold tracking-tight flex items-center gap-2 ${signalColor}`}>
              {signal?.direction === 'BUY' && <TrendingUp className="w-6 h-6" />}
              {signal?.direction === 'SELL' && <TrendingDown className="w-6 h-6" />}
              <span>{signal?.direction ?? 'LOADING'}</span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-[#9CA3AF]">{t(language, 'confidence')}</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F3D882] tabular-nums">
              {signal ? `${signal.confidenceScore}/100` : '--'}
            </div>
          </div>
        </div>

        {signal ? (
          <>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 pt-3 border-t border-white/8 text-xs">
              <div>
                <span className="text-[#9CA3AF] block">{t(language, 'trend')}</span>
                <span className="font-mono font-medium text-[#F5F2EA]">{signal.trend}</span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block">{t(language, 'pattern')}</span>
                <span className="font-medium text-[#F5F2EA] truncate block">{signal.candlestickPattern}</span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block">{t(language, 'volatility')}</span>
                <span className="font-mono font-medium text-[#F5F2EA]">
                  {signal.atr.toFixed(2)} · {signal.atrFilter.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block">RSI(14) · MACD</span>
                <span className="font-mono text-[#F5F2EA] tabular-nums">
                  {signal.rsi.toFixed(1)} · {signal.macd.histogram >= 0 ? '+' : ''}
                  {signal.macd.histogram.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block">EMA 9 / 21 / 50</span>
                <span className="font-mono text-[#F5F2EA] tabular-nums">
                  {signal.ema9.toFixed(1)} / {signal.ema21.toFixed(1)} / {signal.ema50.toFixed(1)}
                </span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block">{t(language, 'riskReward')}</span>
                <span className="font-mono text-[#F3D882] tabular-nums">1 : {signal.riskRewardRatio.toFixed(1)}</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-white/8 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div>
                <span className="text-[#9CA3AF] block font-sans">{t(language, 'entryPrice')}</span>
                <span className="text-[#F5F2EA] font-semibold">{signal.entryPrice.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block font-sans">{t(language, 'stopLoss')}</span>
                <span className="text-red-400 font-semibold">{signal.stopLoss.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[#9CA3AF] block font-sans">{t(language, 'takeProfit')}</span>
                <span className="text-emerald-400 font-semibold">{signal.takeProfit.toFixed(2)}</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-white/8 text-xs text-[#9CA3AF]">
              <span className="text-[#D4AF37] font-medium">{t(language, 'supportResistance')}: </span>
              <span className="font-mono tabular-nums">
                S: {signal.supportLevels.map((v) => v.toFixed(2)).join(', ')} · R:{' '}
                {signal.resistanceLevels.map((v) => v.toFixed(2)).join(', ')}
              </span>
            </div>

            <ul className="mt-2.5 space-y-1 text-xs text-[#B8B4A8]">
              {signal.reasons.slice(0, 3).map((r) => (
                <li key={r} className="truncate">
                  · {r}
                </li>
              ))}
            </ul>

            <p className="mt-3 text-[11px] leading-relaxed text-[#7C7A72]">{signal.disclaimer}</p>
          </>
        ) : (
          <div className="mt-4 text-xs text-[#9CA3AF]">Waiting for sufficient live candles to calculate signal.</div>
        )}
      </div>

      {/* Execution & Auto-Trade Controls */}
      <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Demo vs Real Mode */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090A0D] border border-white/10">
          <button
            type="button"
            onClick={() => setAccountMode('DEMO')}
            className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              accountMode === 'DEMO' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
            }`}
          >
            {t(language, 'demoMode')}
          </button>
          <button
            type="button"
            onClick={() => setAccountMode('REAL')}
            className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
              accountMode === 'REAL'
                ? 'bg-red-950/70 text-red-200 border border-red-500/40'
                : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {t(language, 'realMode')}
          </button>
        </div>

        {accountMode === 'REAL' && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-3 py-2.5 text-xs text-amber-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{t(language, 'realLockedNote')}</span>
          </div>
        )}

        {/* Auto Trading ON/OFF */}
        <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#090A0D] border border-[#D4AF37]/15">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bot className={`w-5 h-5 shrink-0 ${riskSettings.autoTradeEnabled ? 'text-[#F3D882]' : 'text-[#6B7280]'}`} />
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#F5F2EA] truncate">{t(language, 'autoTrading')}</div>
              <div className="text-[11px] text-[#9CA3AF] truncate">
                {riskSettings.emergencyStopActive
                  ? 'Blocked by Emergency STOP'
                  : `Min score ${riskSettings.minAutoConfidence} · Max ${riskSettings.maxOpenTrades} open`}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || riskSettings.emergencyStopActive || accountMode === 'REAL'}
            onClick={() => void onToggleAutoTrade(!riskSettings.autoTradeEnabled)}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              riskSettings.autoTradeEnabled
                ? 'bg-emerald-500 text-[#070709]'
                : 'bg-[#1D2028] text-[#F5F2EA] border border-white/10'
            }`}
          >
            {riskSettings.autoTradeEnabled ? t(language, 'autoOn') : t(language, 'autoOff')}
          </button>
        </div>

        {/* Lot Size Grid (0.01 to 5.00) + Custom */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#D4AF37]">{t(language, 'lotSize')}</span>
            <span className="font-mono text-xs text-[#F5F2EA] tabular-nums">{lotSize.toFixed(2)} lots</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {PRESET_LOTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setLotSize(preset);
                  setCustomLotInput(preset.toFixed(2));
                }}
                className={`min-h-[40px] rounded-lg font-mono text-xs font-medium transition-colors tabular-nums ${
                  Math.abs(lotSize - preset) < 0.001
                    ? 'bg-[#D4AF37] text-[#070709] font-semibold'
                    : 'bg-[#090A0D] text-[#E5E2DA] border border-white/10 hover:border-[#D4AF37]/40'
                }`}
              >
                {preset.toFixed(2)}
              </button>
            ))}
            <div className="col-span-3 sm:col-span-1">
              <input
                type="number"
                min={0.01}
                max={10}
                step={0.01}
                aria-label={t(language, 'customLot')}
                placeholder={t(language, 'customLot')}
                value={customLotInput}
                onChange={(e) => {
                  setCustomLotInput(e.target.value);
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 0.01 && val <= 10) {
                    setLotSize(val);
                  }
                }}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#090A0D] border border-[#D4AF37]/25 font-mono text-xs text-[#F3D882] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
        </div>

        {/* Mandatory Stop Loss & Take Profit */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-red-400 mb-1">
              {t(language, 'stopLoss')} *
            </label>
            <input
              type="number"
              step="0.01"
              value={slInput}
              onChange={(e) => setSlInput(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-red-500/30 font-mono text-sm text-[#F5F2EA] focus:outline-none focus:border-red-400 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-emerald-400 mb-1">
              {t(language, 'takeProfit')}
            </label>
            <input
              type="number"
              step="0.01"
              value={tpInput}
              onChange={(e) => setTpInput(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-emerald-500/30 font-mono text-sm text-[#F5F2EA] focus:outline-none focus:border-emerald-400 tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
          <span>{t(language, 'mandatorySlNote')}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => applySignalLevels('BUY')}
              className="text-emerald-400 hover:underline"
            >
              Auto BUY SL/TP
            </button>
            <button
              type="button"
              onClick={() => applySignalLevels('SELL')}
              className="text-red-400 hover:underline"
            >
              Auto SELL SL/TP
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-300">
            {formError}
          </div>
        )}

        {/* Manual BUY / SELL */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={busy || accountMode === 'REAL' || riskSettings.emergencyStopActive}
            onClick={() => void submitSide('BUY')}
            className="min-h-[48px] rounded-xl bg-emerald-500 text-[#070709] font-semibold text-sm hover:bg-emerald-400 active:scale-[0.99] transition-all disabled:opacity-45"
          >
            {t(language, 'manualBuy')}
          </button>
          <button
            type="button"
            disabled={busy || accountMode === 'REAL' || riskSettings.emergencyStopActive}
            onClick={() => void submitSide('SELL')}
            className="min-h-[48px] rounded-xl bg-red-500 text-white font-semibold text-sm hover:bg-red-400 active:scale-[0.99] transition-all disabled:opacity-45"
          >
            {t(language, 'manualSell')}
          </button>
        </div>

        {/* Close All & Emergency STOP */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={busy || openTradesCount === 0}
            onClick={() => void onCloseAll()}
            className="min-h-[44px] rounded-xl border border-[#D4AF37]/30 bg-[#181A20] text-[#F3D882] font-medium text-xs hover:bg-[#D4AF37]/10 disabled:opacity-40 whitespace-nowrap"
          >
            {t(language, 'closeAll')} ({openTradesCount})
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onEmergencyStop()}
            className="min-h-[44px] rounded-xl border border-red-500/60 bg-red-950/60 text-red-200 font-semibold text-xs hover:bg-red-900/70 flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <AlertOctagon className="w-4 h-4 text-red-400" />
            {t(language, 'emergencyStop')}
          </button>
        </div>
      </div>
    </div>
  );
};
