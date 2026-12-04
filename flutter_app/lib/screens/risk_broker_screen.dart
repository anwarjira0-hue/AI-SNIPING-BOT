import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/trading_provider.dart';
import '../theme/app_theme.dart';

class RiskBrokerScreen extends StatefulWidget {
  const RiskBrokerScreen({super.key});

  @override
  State<RiskBrokerScreen> createState() => _RiskBrokerScreenState();
}

class _RiskBrokerScreenState extends State<RiskBrokerScreen> {
  final _dailyLossCtrl = TextEditingController();
  final _drawdownCtrl = TextEditingController();
  final _riskPctCtrl = TextEditingController();
  final _maxTradesCtrl = TextEditingController();
  final _profitTargetCtrl = TextEditingController();
  String _sessionFilter = 'ALL';
  bool _initialized = false;

  @override
  void dispose() {
    _dailyLossCtrl.dispose();
    _drawdownCtrl.dispose();
    _riskPctCtrl.dispose();
    _maxTradesCtrl.dispose();
    _profitTargetCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TradingProvider>();
    final risk = p.riskSettings;
    final broker = p.brokerStatus;

    if (risk != null && !_initialized) {
      _initialized = true;
      _dailyLossCtrl.text = risk.maxDailyLossUsd.toStringAsFixed(0);
      _drawdownCtrl.text = risk.maxDrawdownPct.toStringAsFixed(1);
      _riskPctCtrl.text = risk.riskPerTradePct.toStringAsFixed(1);
      _maxTradesCtrl.text = risk.maxOpenTrades.toString();
      _profitTargetCtrl.text = risk.dailyProfitTargetUsd.toStringAsFixed(0);
      _sessionFilter = risk.sessionFilter;
    }

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Risk Management & Capital Protection',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.lightGold),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _dailyLossCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Max Daily Loss (USD)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _drawdownCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Max Account Drawdown (%)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _riskPctCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Risk Per Trade (%)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _maxTradesCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Max Open Trades'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _profitTargetCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Daily Profit Target (USD)'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: _sessionFilter,
                  decoration: const InputDecoration(labelText: 'Trading Session Filter'),
                  items: const [
                    DropdownMenuItem(value: 'ALL', child: Text('All Sessions')),
                    DropdownMenuItem(value: 'LONDON', child: Text('London Session')),
                    DropdownMenuItem(value: 'NEW_YORK', child: Text('New York Session')),
                    DropdownMenuItem(value: 'OVERLAP', child: Text('London / NY Overlap')),
                    DropdownMenuItem(value: 'ASIAN', child: Text('Asian Session')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _sessionFilter = v);
                  },
                ),
                const SizedBox(height: 14),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(backgroundColor: AppTheme.gold, foregroundColor: AppTheme.obsidian),
                  onPressed: p.busy
                      ? null
                      : () => p.updateRisk({
                            'maxDailyLossUsd': double.tryParse(_dailyLossCtrl.text) ?? 500,
                            'maxDrawdownPct': double.tryParse(_drawdownCtrl.text) ?? 10,
                            'riskPerTradePct': double.tryParse(_riskPctCtrl.text) ?? 1.0,
                            'maxOpenTrades': int.tryParse(_maxTradesCtrl.text) ?? 3,
                            'dailyProfitTargetUsd': double.tryParse(_profitTargetCtrl.text) ?? 1000,
                            'sessionFilter': _sessionFilter,
                          }),
                  child: const Text('Save Risk Rules', style: TextStyle(fontWeight: FontWeight.bold)),
                ),
                if (risk?.emergencyStopActive == true) ...[
                  const SizedBox(height: 8),
                  OutlinedButton(
                    onPressed: p.busy ? null : () => p.updateRisk({'emergencyStopActive': false}),
                    child: const Text('Clear Emergency STOP'),
                  ),
                ],
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: p.busy ? null : () => p.resetDemo(10000, false),
                  child: const Text('Reset Demo Balance (\$10,000)'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Broker Connection Architecture',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.lightGold),
                ),
                const SizedBox(height: 8),
                Text(
                  broker?['blockReason']?.toString() ??
                      'Real trading remains disabled until a supported broker API is securely configured on the backend server.',
                  style: const TextStyle(fontSize: 12.5, color: Colors.amberAccent),
                ),
                const SizedBox(height: 10),
                const Text(
                  '· Broker API secrets are never stored in this Android APK.\n'
                  '· Demo mode runs simulated trades against live market prices.\n'
                  '· Supported brokers: OANDA v20, MetaApi Cloud, Coinbase Advanced.',
                  style: TextStyle(fontSize: 12, color: AppTheme.muted),
                ),
                const SizedBox(height: 12),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Explicit Real-Trading Consent'),
                  value: broker?['userAuthorizedReal'] == true,
                  onChanged: p.busy ? null : (v) => p.authorizeBroker(v),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
