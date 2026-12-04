import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'l10n/app_strings.dart';
import 'providers/trading_provider.dart';
import 'screens/dashboard_screen.dart';
import 'screens/history_screen.dart';
import 'screens/login_screen.dart';
import 'screens/risk_broker_screen.dart';
import 'screens/settings_screen.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => TradingProvider()..initialize(),
      child: const AiScalpingBotApp(),
    ),
  );
}

class AiScalpingBotApp extends StatelessWidget {
  const AiScalpingBotApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AI SCALPING BOT',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.buildDarkTheme(),
      home: const _RootShell(),
    );
  }
}

class _RootShell extends StatefulWidget {
  const _RootShell();

  @override
  State<_RootShell> createState() => _RootShellState();
}

class _RootShellState extends State<_RootShell> {
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<TradingProvider>();
    if (provider.user == null) {
      return const LoginScreen();
    }

    final lang = provider.language;
    const screens = [
      DashboardScreen(),
      HistoryScreen(),
      RiskBrokerScreen(),
      SettingsScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'AI SCALPING BOT',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.lightGold),
        ),
        actions: [
          IconButton(
            tooltip: AppStrings.get(lang, 'logout'),
            icon: const Icon(Icons.logout, color: AppTheme.gold),
            onPressed: provider.logout,
          ),
        ],
      ),
      body: IndexedStack(index: _tabIndex, children: screens),
      bottomNavigationBar: NavigationBar(
        backgroundColor: const Color(0xFF090A0D),
        indicatorColor: AppTheme.gold.withOpacity(0.22),
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.candlestick_chart_outlined),
            selectedIcon: const Icon(Icons.candlestick_chart, color: AppTheme.lightGold),
            label: AppStrings.get(lang, 'terminal'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.history),
            selectedIcon: const Icon(Icons.history, color: AppTheme.lightGold),
            label: AppStrings.get(lang, 'history'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.shield_outlined),
            selectedIcon: const Icon(Icons.shield, color: AppTheme.lightGold),
            label: AppStrings.get(lang, 'riskApi'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.settings_outlined),
            selectedIcon: const Icon(Icons.settings, color: AppTheme.lightGold),
            label: AppStrings.get(lang, 'settings'),
          ),
        ],
      ),
    );
  }
}
