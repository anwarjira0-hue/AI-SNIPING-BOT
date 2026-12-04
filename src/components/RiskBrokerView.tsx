import React, { useEffect, useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { t } from '../i18n/translations.ts';
import type {
  AccountSummary,
  BrokerStatus,
  LanguageCode,
  RiskSettings,
  TradingSession,
} from '../shared/types.ts';

interface RiskBrokerViewProps {
  language: LanguageCode;
  account: AccountSummary;
  riskSettings: RiskSettings;
  brokerStatus: BrokerStatus;
  busy: boolean;
  onSaveRisk: (next: Partial<RiskSettings>) => Promise<void>;
  onResetDemo: (amount: number, clearHistory: boolean) => Promise<void>;
  onAuthorizeBroker: (authorize: boolean) => Promise<void>;
}

export const RiskBrokerView: React.FC<RiskBrokerViewProps> = ({
  language,
  account,
  riskSettings,
  brokerStatus,
  busy,
  onSaveRisk,
  onResetDemo,
  onAuthorizeBroker,
}) => {
  const [maxDailyLossUsd, setMaxDailyLossUsd] = useState(String(riskSettings.maxDailyLossUsd));
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(String(riskSettings.maxDrawdownPct));
  const [riskPerTradePct, setRiskPerTradePct] = useState(String(riskSettings.riskPerTradePct));
  const [maxOpenTrades, setMaxOpenTrades] = useState(String(riskSettings.maxOpenTrades));
  const [dailyProfitTargetUsd, setDailyProfitTargetUsd] = useState(String(riskSettings.dailyProfitTargetUsd));
  const [minAutoConfidence, setMinAutoConfidence] = useState(String(riskSettings.minAutoConfidence));
  const [sessionFilter, setSessionFilter] = useState<TradingSession>(riskSettings.sessionFilter);
  const [resetBalance, setResetBalance] = useState('10000');
  const [clearHistory, setClearHistory] = useState(false);

  useEffect(() => {
    setMaxDailyLossUsd(String(riskSettings.maxDailyLossUsd));
    setMaxDrawdownPct(String(riskSettings.maxDrawdownPct));
    setRiskPerTradePct(String(riskSettings.riskPerTradePct));
    setMaxOpenTrades(String(riskSettings.maxOpenTrades));
    setDailyProfitTargetUsd(String(riskSettings.dailyProfitTargetUsd));
    setMinAutoConfidence(String(riskSettings.minAutoConfidence));
    setSessionFilter(riskSettings.sessionFilter);
  }, [riskSettings]);

  async function handleSaveRisk(e: React.FormEvent) {
    e.preventDefault();
    await onSaveRisk({
      maxDailyLossUsd: Number(maxDailyLossUsd),
      maxDrawdownPct: Number(maxDrawdownPct),
      riskPerTradePct: Number(riskPerTradePct),
      maxOpenTrades: Number(maxOpenTrades),
      dailyProfitTargetUsd: Number(dailyProfitTargetUsd),
      minAutoConfidence: Number(minAutoConfidence),
      sessionFilter,
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Risk Management Card */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F2EA]">
              Risk Management & Capital Protection
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Active session: {account.activeSession} · Drawdown: {account.currentDrawdownPct.toFixed(2)}%
            </p>
          </div>
          {riskSettings.emergencyStopActive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onSaveRisk({ emergencyStopActive: false })}
              className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-xs font-semibold text-red-300 hover:bg-red-500/30 whitespace-nowrap"
            >
              Clear Emergency STOP
            </button>
          )}
        </div>

        <form onSubmit={handleSaveRisk} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Max Daily Loss (USD)</label>
              <input
                type="number"
                min={10}
                max={100000}
                step={10}
                value={maxDailyLossUsd}
                onChange={(e) => setMaxDailyLossUsd(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Max Account Drawdown (%)</label>
              <input
                type="number"
                min={1}
                max={80}
                step={0.5}
                value={maxDrawdownPct}
                onChange={(e) => setMaxDrawdownPct(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Risk Per Trade (%)</label>
              <input
                type="number"
                min={0.1}
                max={10}
                step={0.1}
                value={riskPerTradePct}
                onChange={(e) => setRiskPerTradePct(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Max Open Trades</label>
              <input
                type="number"
                min={1}
                max={20}
                step={1}
                value={maxOpenTrades}
                onChange={(e) => setMaxOpenTrades(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Daily Profit Target (USD)</label>
              <input
                type="number"
                min={0}
                max={250000}
                step={50}
                value={dailyProfitTargetUsd}
                onChange={(e) => setDailyProfitTargetUsd(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D4AF37] mb-1">Auto-Trade Min Score</label>
              <input
                type="number"
                min={50}
                max={90}
                step={1}
                value={minAutoConfidence}
                onChange={(e) => setMinAutoConfidence(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#D4AF37] mb-1">Trading Session Filter</label>
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value as TradingSession)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 text-sm text-[#F5F2EA]"
            >
              <option value="ALL">All Sessions (24/7 for Crypto & Gold Proxy)</option>
              <option value="LONDON">London Session (07:00 – 16:00 UTC)</option>
              <option value="NEW_YORK">New York Session (12:00 – 21:00 UTC)</option>
              <option value="OVERLAP">London / NY Overlap (12:00 – 16:00 UTC)</option>
              <option value="ASIAN">Asian Session (00:00 – 09:00 UTC)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#E5C158] to-[#B8891E] text-[#070709] font-semibold text-sm hover:brightness-105 disabled:opacity-50"
          >
            {t(language, 'saveRisk')}
          </button>
        </form>

        {/* Demo Wallet Reset */}
        <div className="pt-4 border-t border-white/10 space-y-3">
          <div className="text-xs font-medium text-[#F5F2EA]">Virtual Demo Wallet Controls</div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min={500}
              max={100000}
              step={500}
              value={resetBalance}
              onChange={(e) => setResetBalance(e.target.value)}
              className="w-36 min-h-[44px] px-3 rounded-xl bg-[#090A0D] border border-white/10 font-mono text-sm text-[#F5F2EA]"
            />
            <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
              <input
                type="checkbox"
                checked={clearHistory}
                onChange={(e) => setClearHistory(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Clear trade history
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onResetDemo(Number(resetBalance) || 10000, clearHistory)}
              className="ml-auto min-h-[44px] px-4 rounded-xl border border-[#D4AF37]/30 text-xs font-semibold text-[#F3D882] hover:bg-[#D4AF37]/10"
            >
              {t(language, 'resetDemo')}
            </button>
          </div>
        </div>
      </section>

      {/* Broker Connection Architecture */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F2EA]">
              {t(language, 'brokerArchitecture')}
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Environment: {brokerStatus.environment.toUpperCase()} · Server Secrets:{' '}
              {brokerStatus.hasServerSecrets ? 'Configured' : 'Not Configured'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Lock className="w-4 h-4" />
            <span>{brokerStatus.realTradingAllowed ? 'REAL ENABLED' : 'REAL LOCKED'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{brokerStatus.blockReason}</span>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-medium text-[#D4AF37]">Supported Documented Broker APIs</div>
          {brokerStatus.supportedBrokers.map((broker) => (
            <div
              key={broker.id}
              className="rounded-xl bg-[#090A0D] border border-white/8 p-3.5 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-[#F5F2EA]">{broker.name}</div>
                <div className="text-xs text-[#9CA3AF]">
                  {broker.instruments.join(', ')} · {broker.authMethod}
                </div>
              </div>
              <span className="text-[11px] font-mono text-[#D4AF37]">
                {brokerStatus.configuredProvider === broker.id ? 'ACTIVE CONFIG' : 'SERVER ONLY'}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="text-xs font-medium text-[#F5F2EA] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            Security Guarantees
          </div>
          <ul className="space-y-1.5 text-xs text-[#9CA3AF]">
            {brokerStatus.securityNotes.map((note) => (
              <li key={note}>· {note}</li>
            ))}
          </ul>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="text-xs text-[#9CA3AF]">
            Explicit User Authorization for Live Broker Routing
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAuthorizeBroker(!brokerStatus.userAuthorizedReal)}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
              brokerStatus.userAuthorizedReal
                ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F3D882]'
                : 'border-white/15 bg-[#090A0D] text-[#9CA3AF]'
            }`}
          >
            {brokerStatus.userAuthorizedReal ? 'Authorized (Awaiting Server API)' : 'Grant Consent'}
          </button>
        </div>
      </section>
    </div>
  );
};
