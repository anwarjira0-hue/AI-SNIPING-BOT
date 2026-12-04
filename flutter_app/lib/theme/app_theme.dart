import 'package:flutter/material.dart';

class AppTheme {
  static const Color obsidian = Color(0xFF070709);
  static const Color carbon = Color(0xFF111216);
  static const Color graphite = Color(0xFF181A20);
  static const Color gold = Color(0xFFD4AF37);
  static const Color lightGold = Color(0xFFF3D882);
  static const Color ivory = Color(0xFFF5F2EA);
  static const Color muted = Color(0xFF9CA3AF);
  static const Color emerald = Color(0xFF10B981);
  static const Color crimson = Color(0xFFEF4444);

  static ThemeData buildDarkTheme() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: obsidian,
      colorScheme: const ColorScheme.dark(
        primary: gold,
        onPrimary: obsidian,
        secondary: lightGold,
        onSecondary: obsidian,
        surface: carbon,
        onSurface: ivory,
        error: crimson,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Color(0xFF090A0D),
        foregroundColor: ivory,
        elevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: carbon,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: gold.withOpacity(0.22)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFF090A0D),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: gold.withOpacity(0.22)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: gold.withOpacity(0.18)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: gold, width: 1.5),
        ),
      ),
    );
  }
}
