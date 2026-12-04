import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../providers/trading_provider.dart';
import '../theme/app_theme.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TradingProvider>();
    final user = p.user;
    final lang = p.language;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        if (user != null)
          Card(
            child: ListTile(
              leading: const CircleAvatar(
                backgroundColor: AppTheme.gold,
                foregroundColor: AppTheme.obsidian,
                child: Icon(Icons.person),
              ),
              title: Text(user.name, style: const TextStyle(fontWeight: FontWeight.bold)),
              subtitle: Text(user.email, style: const TextStyle(color: AppTheme.muted)),
            ),
          ),
        const SizedBox(height: 10),
        Card(
          child: Column(
            children: [
              ListTile(
                title: const Text('Language / Afaan'),
                trailing: DropdownButton<String>(
                  value: lang,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(value: 'en', child: Text('English')),
                    DropdownMenuItem(value: 'om', child: Text('Afaan Oromo')),
                  ],
                  onChanged: (v) {
                    if (v != null) p.updateProfile(preferredLanguage: v);
                  },
                ),
              ),
              SwitchListTile(
                title: const Text('Sound & Haptic Alerts'),
                value: user?.soundNotifications ?? true,
                onChanged: (v) => p.updateProfile(soundNotifications: v),
              ),
              SwitchListTile(
                title: const Text('Black & Gold Theme'),
                value: user?.darkTheme ?? true,
                onChanged: (v) => p.updateProfile(darkTheme: v),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SizedBox(
          height: 48,
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: Colors.redAccent,
              side: const BorderSide(color: Colors.redAccent),
            ),
            onPressed: p.logout,
            icon: const Icon(Icons.logout),
            label: Text(AppStrings.get(lang, 'logout')),
          ),
        ),
      ],
    );
  }
}
