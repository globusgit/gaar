library mobile.core.theme.app_theme;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class AppTheme {
  AppTheme._();

  // ── Brand colours ───────────────────────────────────────────────────────────
  static const Color primary       = Color(0xFF4F46E5); // indigo-600
  static const Color primaryLight  = Color(0xFF6366F1); // indigo-500
  static const Color primaryDark   = Color(0xFF3730A3); // indigo-700
  static const Color accent        = Color(0xFF06B6D4); // cyan-500

  static const Color success  = Color(0xFF10B981); // emerald-500
  static const Color warning  = Color(0xFFF59E0B); // amber-500
  static const Color danger   = Color(0xFFEF4444); // red-500
  static const Color info     = Color(0xFF3B82F6); // blue-500
  static const Color purple   = Color(0xFF8B5CF6); // violet-500
  static const Color orange   = Color(0xFFF97316); // orange-500
  static const Color teal     = Color(0xFF14B8A6); // teal-500

  static const Color secondary     = Color(0xFF64748B); // slate-500

  // ── Background / Surface ────────────────────────────────────────────────────
  static const Color background    = Color(0xFFF8FAFC); // slate-50
  static const Color surface       = Color(0xFFFFFFFF);
  static const Color surfaceVariant= Color(0xFFF1F5F9); // slate-100
  static const Color cardSurface   = Color(0xFFFFFFFF);

  // ── Text ────────────────────────────────────────────────────────────────────
  static const Color textPrimary   = Color(0xFF0F172A); // slate-900
  static const Color textSecondary = Color(0xFF64748B); // slate-500
  static const Color textTertiary  = Color(0xFF94A3B8); // slate-400
  static const Color divider       = Color(0xFFE2E8F0); // slate-200

  // ── Gradient helpers ─────────────────────────────────────────────────────────
  static LinearGradient primaryGradient = const LinearGradient(
    colors: [primary, primaryLight],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient headerGradient = const LinearGradient(
    colors: [Color(0xFF3730A3), Color(0xFF4F46E5), Color(0xFF6366F1)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  // ── Module colours (icon+card accent) ──────────────────────────────────────
  static const Color tenderColor      = Color(0xFF4F46E5);
  static const Color workOrderColor   = Color(0xFF06B6D4);
  static const Color paymentColor     = Color(0xFF10B981);
  static const Color receivableColor  = Color(0xFFF59E0B);
  static const Color fundReqColor     = Color(0xFF8B5CF6);
  static const Color employeeColor    = Color(0xFF3B82F6);
  static const Color clientColor      = Color(0xFFF97316);

  // ── ThemeData ────────────────────────────────────────────────────────────────
  static ThemeData lightTheme() {
    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: primary,
      onPrimary: Colors.white,
      primaryContainer: Color(0xFFE0E7FF),
      onPrimaryContainer: primaryDark,
      secondary: secondary,
      onSecondary: Colors.white,
      secondaryContainer: Color(0xFFF1F5F9),
      onSecondaryContainer: Color(0xFF1E293B),
      tertiary: accent,
      onTertiary: Colors.white,
      error: danger,
      onError: Colors.white,
      surface: surface,
      onSurface: textPrimary,
      surfaceContainerHighest: surfaceVariant,
      onSurfaceVariant: textSecondary,
      outline: divider,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: background,

      // AppBar
      appBarTheme: const AppBarTheme(
        centerTitle: false,
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: primary,
        foregroundColor: Colors.white,
        systemOverlayStyle: SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          statusBarIconBrightness: Brightness.light,
        ),
        titleTextStyle: TextStyle(
          color: Colors.white,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.3,
        ),
        iconTheme: IconThemeData(color: Colors.white),
        actionsIconTheme: IconThemeData(color: Colors.white),
      ),

      // Buttons
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(vertical: 15, horizontal: 24),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(
            fontWeight: FontWeight.w600,
            fontSize: 15,
            letterSpacing: 0.2,
          ),
        ),
      ),

      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primary,
          padding: const EdgeInsets.symmetric(vertical: 15, horizontal: 24),
          side: const BorderSide(color: primary, width: 1.5),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        ),
      ),

      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primary,
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
        ),
      ),

      // Input
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceVariant,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: divider, width: 1),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: primary, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: danger, width: 1),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        labelStyle: const TextStyle(color: textSecondary, fontWeight: FontWeight.w500),
        hintStyle: TextStyle(color: textTertiary, fontSize: 14),
        prefixIconColor: textSecondary,
      ),

      // Cards
      cardTheme: CardThemeData(
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: divider, width: 1),
        ),
        color: cardSurface,
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      ),

      // Chip
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        labelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
      ),

      // ListTile
      listTileTheme: const ListTileThemeData(
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        minVerticalPadding: 8,
      ),

      // BottomNav
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        type: BottomNavigationBarType.fixed,
        selectedItemColor: primary,
        unselectedItemColor: textSecondary,
        elevation: 0,
        backgroundColor: surface,
        selectedLabelStyle: TextStyle(fontWeight: FontWeight.w600, fontSize: 11),
        unselectedLabelStyle: TextStyle(fontSize: 11),
      ),

      // Divider
      dividerTheme: const DividerThemeData(
        color: divider,
        thickness: 1,
        space: 1,
      ),

      // FloatingActionButton
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 4,
        shape: CircleBorder(),
      ),

      // Typography
      textTheme: const TextTheme(
        displayLarge : TextStyle(color: textPrimary, fontWeight: FontWeight.w800, letterSpacing: -1.5),
        displayMedium: TextStyle(color: textPrimary, fontWeight: FontWeight.w700, letterSpacing: -0.5),
        displaySmall : TextStyle(color: textPrimary, fontWeight: FontWeight.w700),
        headlineLarge: TextStyle(color: textPrimary, fontWeight: FontWeight.w700, letterSpacing: -0.5),
        headlineMedium: TextStyle(color: textPrimary, fontWeight: FontWeight.w700, letterSpacing: -0.3),
        headlineSmall: TextStyle(color: textPrimary, fontWeight: FontWeight.w600),
        titleLarge  : TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 18),
        titleMedium : TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 16),
        titleSmall  : TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 14),
        bodyLarge   : TextStyle(color: textPrimary, fontSize: 16),
        bodyMedium  : TextStyle(color: textPrimary, fontSize: 14),
        bodySmall   : TextStyle(color: textSecondary, fontSize: 12),
        labelLarge  : TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 14),
        labelMedium : TextStyle(color: textSecondary, fontSize: 12),
        labelSmall  : TextStyle(color: textTertiary, fontSize: 11),
      ),
    );
  }
}
