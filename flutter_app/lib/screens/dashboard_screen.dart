import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../providers/trading_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/candlestick_chart.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  static const List<String> _timeframes = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
  static const List<double> _lots = [0.01, 0.02, 0.05, 0.10, 0.20, 0.50, 1.00, 2.00, 5.00];

  double _lotSize = 0.05;
  bool _realModeSelected = false;
  final _customLotCtrl = TextEditingController(text: '0.05');
  final _slCtrl = TextEditingController();
  final _tpCtrl = TextEditingController();
  String? _lastSyncedSymbol;

  @override
  void dispose() {
    _customLotCtrl.dispose();
    _slCtrl.dispose();
    _tpCtrl.dispose();
    super.dispose();
  }

  void _syncSuggestedLevels(TradingProvider p) {
    final sig = p.signal;
    if (sig != null && (_lastSyncedSymbol != p.symbol || _slCtrl.text.isEmpty)) {
      _lastSyncedSymbol = p.symbol;
      _slCtrl.text = sig.stopLoss.toStringAsFixed(2);
      _tpCtrl.text = sig.takeProfit.toStringAsFixed(2);
    }
  }

  Future<void> _submitOrder(TradingProvider p, String side) async {
    if (_realModeSelected) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Real trading is locked until a broker API is configured on the server.')),
      );
      return;
    }
    final ticker = p.activeTicker;
    if (ticker == null || !ticker.isConnected) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Live market feed must be connected.')),
      );
      return;
    }

    final entry = side == 'BUY' ? ticker.ask : ticker.bid;
    final dist = (p.signal?.atr ?? (p.symbol == 'XAUUSD' ? 2.2 : 120)) * 1.5;
    double sl = double.tryParse(_slCtrl.text) ?? 0;
    double tp = double.tryParse(_tpCtrl.text) ?? 0;

    if (sl <= 0 || (side == 'BUY' && sl >= entry) || (side == 'SELL' && sl <= entry)) {
      sl = side == 'BUY' ? entry - dist : entry + dist;
      _slCtrl.text = sl.toStringAsFixed(2);
    }
    if (tp <= 0 || (side == 'BUY' && tp <= entry) || (side == 'SELL' && tp >= entry)) {
      tp = side == 'BUY' ? entry + dist * 2 : entry - dist * 2;
      _tpCtrl.text = tp.toStringAsFixed(2);
    }

    await p.executeOrder(side: side, lotSize: _lotSize, stopLoss: sl, takeProfit: tp);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TradingProvider>();
    _syncSuggestedLevels(p);
    final lang = p.language;
    final acc = p.account;
    final ticker = p.activeTicker;
    final sig = p.signal;
    final risk = p.riskSettings;

    return RefreshIndicator(
      color: AppTheme.gold,
      onRefresh: p.refreshAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
        children: [
          if (p.errorMessage != null)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.red.shade900.withOpacity(0.4),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(p.errorMessage!, style: const TextStyle(color: Colors.redAccent, fontSize: 12)),
            ),
          // Account Metrics Grid
          if (acc != null)
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 2.35,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              children: [
                _KpiCard(AppStrings.get(lang, 'balance'), '\$${acc.demoBalance.toStringAsFixed(2)}', AppTheme.ivory),
                _KpiCard(AppStrings.get(lang, 'equity'), '\$${acc.equity.toStringAsFixed(2)}', AppTheme.lightGold),
                _KpiCard(
                  AppStrings.get(lang, 'dailyPnl'),
                  '${acc.dailyPnl >= 0 ? '+' : ''}\$${acc.dailyPnl.toStringAsFixed(2)}',
                  acc.dailyPnl >= 0 ? AppTheme.emerald : AppTheme.crimson,
                ),
                _KpiCard(
                  AppStrings.get(lang, 'totalProfit'),
                  '${acc.totalProfit >= 0 ? '+' : ''}\$${acc.totalProfit.toStringAsFixed(2)}',
                  acc.totalProfit >= 0 ? AppTheme.emerald : AppTheme.crimson,
                ),
                _KpiCard(AppStrings.get(lang, 'openTrades'), '${acc.openTradesCount}', AppTheme.ivory),
                _KpiCard(AppStrings.get(lang, 'winRate'), '${acc.winRate.toStringAsFixed(1)}%', AppTheme.lightGold),
                _KpiCard(AppStrings.get(lang, 'market'), ticker?.marketStatus ?? '--', AppTheme.lightGold),
                _KpiCard(
                  AppStrings.get(lang, 'feed'),
                  ticker?.isConnected == true ? AppStrings.get(lang, 'connected') : AppStrings.get(lang, 'disconnected'),
                  ticker?.isConnected == true ? AppTheme.emerald : AppTheme.crimson,
                ),
              ],
            ),
          const SizedBox(height: 12),

          // Market Selector (ONLY XAUUSD and BTCUSD)
          Row(
            children: ['XAUUSD', 'BTCUSD'].map((sym) {
              final active = p.symbol == sym;
              final itemTicker = p.tickers[sym];
              return Expanded(
                child: Padding(
                  padding: EdgeInsets.only(right: sym == 'XAUUSD' ? 6 : 0, left: sym == 'BTCUSD' ? 6 : 0),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => p.setMarket(sym),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: active ? AppTheme.gold : AppTheme.carbon,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.gold.withOpacity(0.3)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            sym == 'XAUUSD' ? 'XAUUSD · Gold' : 'BTCUSD · Bitcoin',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: active ? AppTheme.obsidian : AppTheme.ivory,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            itemTicker?.isConnected == true ? '\$${itemTicker!.last.toStringAsFixed(2)}' : 'Offline',
                            style: TextStyle(
                              fontSize: 13,
                              fontFamily: 'monospace',
                              fontWeight: FontWeight.bold,
                              color: active ? AppTheme.obsidian : AppTheme.lightGold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 10),

          // Live Bid/Ask + Timeframe Scroller
          if (ticker != null && ticker.isConnected)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                'Bid ${ticker.bid.toStringAsFixed(2)}  ·  Ask ${ticker.ask.toStringAsFixed(2)}  ·  Spread ${ticker.spread.toStringAsFixed(2)}  ·  ${ticker.source}',
                style: const TextStyle(fontSize: 11.5, fontFamily: 'monospace', color: AppTheme.muted),
              ),
            ),

          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _timeframes.map((tf) {
                final selected = p.timeframe == tf;
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(tf, style: const TextStyle(fontFamily: 'monospace', fontSize: 12)),
                    selected: selected,
                    selectedColor: AppTheme.gold,
                    labelStyle: TextStyle(color: selected ? AppTheme.obsidian : AppTheme.ivory),
                    onSelected: (_) => p.setTimeframe(tf),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 10),

          // Live Candlestick Chart
          CandlestickChartWidget(
            symbol: p.symbol,
            candles: p.candles,
            indicators: p.indicators,
            signal: sig,
            openTrades: p.openTrades,
          ),
          const SizedBox(height: 12),

          // AI Scalping Signal Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: sig == null
                  ? const Text('Analyzing live candles...', style: TextStyle(color: AppTheme.muted))
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  AppStrings.get(lang, 'aiSignal'),
                                  style: const TextStyle(fontSize: 12, color: AppTheme.gold),
                                ),
                                Text(
                                  sig.direction,
                                  style: TextStyle(
                                    fontSize: 22,
                                    fontWeight: FontWeight.bold,
                                    color: sig.direction == 'BUY'
                                        ? AppTheme.emerald
                                        : sig.direction == 'SELL'
                                            ? AppTheme.crimson
                                            : AppTheme.lightGold,
                                  ),
                                ),
                              ],
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                const Text('Confluence', style: TextStyle(fontSize: 11, color: AppTheme.muted)),
                                Text(
                                  '${sig.confidenceScore}/100',
                                  style: const TextStyle(
                                    fontSize: 18,
                                    fontFamily: 'monospace',
                                    fontWeight: FontWeight.bold,
                                    color: AppTheme.lightGold,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                        const Divider(height: 18, color: Colors.white12),
                        Text(
                          'Trend: ${sig.trend}  ·  Pattern: ${sig.candlestickPattern}',
                          style: const TextStyle(fontSize: 12, color: AppTheme.ivory),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'RSI ${sig.rsi.toStringAsFixed(1)} · MACD ${sig.macdHist.toStringAsFixed(2)} · ATR ${sig.atr.toStringAsFixed(2)} (${sig.atrFilter})',
                          style: const TextStyle(fontSize: 11.5, fontFamily: 'monospace', color: AppTheme.muted),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'EMA9 ${sig.ema9.toStringAsFixed(1)} · EMA21 ${sig.ema21.toStringAsFixed(1)} · EMA50 ${sig.ema50.toStringAsFixed(1)}',
                          style: const TextStyle(fontSize: 11.5, fontFamily: 'monospace', color: AppTheme.muted),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Entry ${sig.entryPrice.toStringAsFixed(2)}  ·  SL ${sig.stopLoss.toStringAsFixed(2)}  ·  TP ${sig.takeProfit.toStringAsFixed(2)}  ·  R:R 1:${sig.riskRewardRatio.toStringAsFixed(1)}',
                          style: const TextStyle(fontSize: 12, fontFamily: 'monospace', color: AppTheme.lightGold),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          sig.disclaimer,
                          style: const TextStyle(fontSize: 10.5, color: AppTheme.muted),
                        ),
                      ],
                    ),
            ),
          ),
          const SizedBox(height: 12),

          // Execution Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SegmentedButton<bool>(
                    segments: [
                      ButtonSegment(value: false, label: Text(AppStrings.get(lang, 'demoMode'))),
                      ButtonSegment(value: true, label: Text(AppStrings.get(lang, 'realMode'))),
                    ],
                    selected: {_realModeSelected},
                    onSelectionChanged: (s) => setState(() => _realModeSelected = s.first),
                  ),
                  const SizedBox(height: 12),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    activeColor: AppTheme.emerald,
                    title: Text(AppStrings.get(lang, 'autoTrading')),
                    subtitle: Text(
                      risk?.emergencyStopActive == true
                          ? 'Blocked by Emergency STOP'
                          : 'Simulated demo execution only',
                      style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                    ),
                    value: risk?.autoTradeEnabled ?? false,
                    onChanged: (p.busy || risk?.emergencyStopActive == true || _realModeSelected)
                        ? null
                        : (val) => p.toggleAutoTrade(val),
                  ),
                  const SizedBox(height: 8),
                  const Text('Lot Size', style: TextStyle(fontSize: 12, color: AppTheme.gold)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: _lots.map((l) {
                      final active = (_lotSize - l).abs() < 0.001;
                      return ChoiceChip(
                        label: Text(l.toStringAsFixed(2), style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5)),
                        selected: active,
                        selectedColor: AppTheme.gold,
                        labelStyle: TextStyle(color: active ? AppTheme.obsidian : AppTheme.ivory),
                        onSelected: (_) => setState(() {
                          _lotSize = l;
                          _customLotCtrl.text = l.toStringAsFixed(2);
                        }),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _customLotCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'Custom Lot Size (0.01 - 10.00)'),
                    onChanged: (val) {
                      final parsed = double.tryParse(val);
                      if (parsed != null && parsed >= 0.01 && parsed <= 10) {
                        setState(() => _lotSize = parsed);
                      }
                    },
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _slCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(labelText: 'Stop Loss *'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _tpCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(labelText: 'Take Profit'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: SizedBox(
                          height: 48,
                          child: ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.emerald,
                              foregroundColor: AppTheme.obsidian,
                            ),
                            onPressed: p.busy ? null : () => _submitOrder(p, 'BUY'),
                            child: Text(AppStrings.get(lang, 'manualBuy'), style: const TextStyle(fontWeight: FontWeight.bold)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: SizedBox(
                          height: 48,
                          child: ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.crimson,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: p.busy ? null : () => _submitOrder(p, 'SELL'),
                            child: Text(AppStrings.get(lang, 'manualSell'), style: const TextStyle(fontWeight: FontWeight.bold)),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: p.busy || p.openTrades.isEmpty ? null : p.closeAllTrades,
                          child: Text('${AppStrings.get(lang, 'closeAll')} (${p.openTrades.length})'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.redAccent,
                            side: const BorderSide(color: Colors.redAccent),
                          ),
                          onPressed: p.busy ? null : p.emergencyStop,
                          child: Text(AppStrings.get(lang, 'emergencyStop')),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _KpiCard(this.label, this.value, this.valueColor);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppTheme.carbon,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.gold.withOpacity(0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: AppTheme.muted), overflow: TextOverflow.ellipsis),
          const SizedBox(height: 2),
          Text(
            value,
            style: TextStyle(fontSize: 14, fontFamily: 'monospace', fontWeight: FontWeight.bold, color: valueColor),
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}
