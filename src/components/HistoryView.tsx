import React, { useMemo, useState } from 'react';
import { t } from '../i18n/translations.ts';
import type { AccountSummary, LanguageCode, TradeRecord, TradingSymbol } from '../shared/types.ts';

interface HistoryViewProps {
  language: LanguageCode;
  account: AccountSummary;
  openTrades: TradeRecord[];
  closedTrades: TradeRecord[];
  onCloseTrade: (id: string) => Promise<void>;
  busy: boolean;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  language,
  account,
  openTrades,
  closedTrades,
  onCloseTrade,
  busy,
}) => {
  const [symbolFilter, setSymbolFilter] = useState<'ALL' | TradingSymbol>('ALL');

  const filteredClosed = useMemo(() => {
    if (symbolFilter === 'ALL') return closedTrades;
    return closedTrades.filter((tr) => tr.symbol === symbolFilter);
  }, [closedTrades, symbolFilter]);

  const stats = useMemo(() => {
    const grossProfit = closedTrades
      .filter((tr) => tr.pnlUsd > 0)
      .reduce((acc, tr) => acc + tr.pnlUsd, 0);
    const grossLoss = Math.abs(
      closedTrades.filter((tr) => tr.pnlUsd < 0).reduce((acc, tr) => acc + tr.pnlUsd, 0)
    );
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 9.99 : 0;
    return {
      grossProfit,
      grossLoss,
      profitFactor,
    };
  }, [closedTrades]);

  return (
    <div className="space-y-6">
      {/* Win/Loss Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4">
          <div className="text-xs text-[#9CA3AF]">{t(language, 'winRate')}</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#F3D882] tabular-nums">
            {account.winRate.toFixed(1)}%
          </div>
          <div className="mt-0.5 text-xs text-[#9CA3AF] tabular-nums">
            {account.winCount}W / {account.lossCount}L
          </div>
        </div>

        <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4">
          <div className="text-xs text-[#9CA3AF]">Profit Factor</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#F5F2EA] tabular-nums">
            {stats.profitFactor.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-[#9CA3AF] tabular-nums">
            {account.closedTradesCount} closed
          </div>
        </div>

        <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4">
          <div className="text-xs text-[#9CA3AF]">Gross Profit</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            +${stats.grossProfit.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-[#9CA3AF]">Demo ledger</div>
        </div>

        <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-4">
          <div className="text-xs text-[#9CA3AF]">Gross Loss</div>
          <div className="mt-1 font-mono text-xl font-bold text-red-400 tabular-nums">
            -${stats.grossLoss.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-[#9CA3AF]">Demo ledger</div>
        </div>
      </div>

      {/* Open Trades */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#D4AF37]/15 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#F5F2EA]">
            {t(language, 'openTrades')} ({openTrades.length})
          </h2>
          <span className="text-xs text-[#9CA3AF]">{t(language, 'demoMode')}</span>
        </div>

        {openTrades.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-[#9CA3AF]">{t(language, 'noOpenTrades')}</div>
        ) : (
          <div className="divide-y divide-white/8">
            {openTrades.map((trade) => {
              const pnlPositive = trade.pnlUsd >= 0;
              return (
                <div
                  key={trade.id}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className={trade.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'}>
                        {trade.side}
                      </span>
                      <span className="text-[#F5F2EA]">{trade.symbol}</span>
                      <span className="text-xs font-mono text-[#D4AF37] tabular-nums">
                        {trade.lotSize.toFixed(2)} lot
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-[#9CA3AF] tabular-nums">
                      Entry {trade.entryPrice.toFixed(2)} · SL {trade.stopLoss.toFixed(2)} · TP{' '}
                      {trade.takeProfit.toFixed(2)}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 ml-auto">
                    <div
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        pnlPositive ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {pnlPositive ? '+' : ''}
                      ${trade.pnlUsd.toFixed(2)}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onCloseTrade(trade.id)}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[#D4AF37]/30 text-xs font-medium text-[#F3D882] hover:bg-[#D4AF37]/10 disabled:opacity-50"
                    >
                      {t(language, 'closeTrade')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Closed Trades */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#D4AF37]/15 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#F5F2EA]">
            {t(language, 'closedTrades')} ({filteredClosed.length})
          </h2>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090A0D] border border-white/10">
            {(['ALL', 'XAUUSD', 'BTCUSD'] as const).map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setSymbolFilter(sym)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  symbolFilter === sym ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
                }`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        {filteredClosed.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-[#9CA3AF]">{t(language, 'noClosedTrades')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#9CA3AF]">
                  <th className="py-2.5 px-4 font-medium">Pair / Side</th>
                  <th className="py-2.5 px-3 font-medium text-right">Lot</th>
                  <th className="py-2.5 px-3 font-medium text-right">Entry</th>
                  <th className="py-2.5 px-3 font-medium text-right">Exit</th>
                  <th className="py-2.5 px-3 font-medium text-right">P&L</th>
                  <th className="py-2.5 px-4 font-medium text-right">Closed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-xs">
                {filteredClosed.map((tr) => (
                  <tr key={tr.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={tr.side === 'BUY' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                        {tr.side}
                      </span>{' '}
                      <span className="text-[#F5F2EA] font-medium">{tr.symbol}</span>
                      {tr.closeReason && (
                        <span className="text-[#9CA3AF]"> · {tr.closeReason.replace('_', ' ')}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#E5E2DA] tabular-nums">
                      {tr.lotSize.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#E5E2DA] tabular-nums">
                      {tr.entryPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#E5E2DA] tabular-nums">
                      {(tr.exitPrice ?? tr.entryPrice).toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                        tr.pnlUsd >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {tr.pnlUsd >= 0 ? '+' : ''}${tr.pnlUsd.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {tr.closedAt ? new Date(tr.closedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
