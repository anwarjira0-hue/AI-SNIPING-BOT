import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/trading_provider.dart';
import '../theme/app_theme.dart';

class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TradingProvider>();
    final acc = p.account;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        if (acc != null)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _StatCol('Win Rate', '${acc.winRate.toStringAsFixed(1)}%', AppTheme.lightGold),
                  _StatCol('Wins', '${acc.winCount}', AppTheme.emerald),
                  _StatCol('Losses', '${acc.lossCount}', AppTheme.crimson),
                  _StatCol('Closed', '${acc.closedTradesCount}', AppTheme.ivory),
                ],
              ),
            ),
          ),
        const SizedBox(height: 12),
        const Text('Open Positions', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppTheme.lightGold)),
        const SizedBox(height: 6),
        if (p.openTrades.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No open demo positions.', style: TextStyle(color: AppTheme.muted)),
            ),
          )
        else
          ...p.openTrades.map((tr) {
            return Card(
              child: ListTile(
                title: Text('${tr.side} ${tr.symbol} · ${tr.lotSize.toStringAsFixed(2)} lot'),
                subtitle: Text(
                  'Entry ${tr.entryPrice.toStringAsFixed(2)} · SL ${tr.stopLoss.toStringAsFixed(2)} · TP ${tr.takeProfit.toStringAsFixed(2)}',
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5),
                ),
                trailing: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      '${tr.pnlUsd >= 0 ? '+' : ''}\$${tr.pnlUsd.toStringAsFixed(2)}',
                      style: TextStyle(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.bold,
                        color: tr.pnlUsd >= 0 ? AppTheme.emerald : AppTheme.crimson,
                      ),
                    ),
                    InkWell(
                      onTap: p.busy ? null : () => p.closeTrade(tr.id),
                      child: const Text('Close', style: TextStyle(color: AppTheme.gold, fontSize: 12)),
                    ),
                  ],
                ),
              ),
            );
          }),
        const SizedBox(height: 16),
        const Text('Closed Trades', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppTheme.lightGold)),
        const SizedBox(height: 6),
        if (p.closedTrades.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No closed trades recorded yet.', style: TextStyle(color: AppTheme.muted)),
            ),
          )
        else
          ...p.closedTrades.map((tr) {
            return Card(
              child: ListTile(
                title: Text('${tr.side} ${tr.symbol} · ${tr.lotSize.toStringAsFixed(2)} lot'),
                subtitle: Text(
                  'In ${tr.entryPrice.toStringAsFixed(2)} → Out ${(tr.exitPrice ?? tr.entryPrice).toStringAsFixed(2)} · ${tr.closeReason ?? ''}',
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5),
                ),
                trailing: Text(
                  '${tr.pnlUsd >= 0 ? '+' : ''}\$${tr.pnlUsd.toStringAsFixed(2)}',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.bold,
                    color: tr.pnlUsd >= 0 ? AppTheme.emerald : AppTheme.crimson,
                  ),
                ),
              ),
            );
          }),
      ],
    );
  }
}

class _StatCol extends StatelessWidget {
  final String title;
  final String val;
  final Color color;
  const _StatCol(this.title, this.val, this.color);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(title, style: const TextStyle(fontSize: 11, color: AppTheme.muted)),
        const SizedBox(height: 3),
        Text(val, style: TextStyle(fontSize: 16, fontFamily: 'monospace', fontWeight: FontWeight.bold, color: color)),
      ],
    );
  }
}
