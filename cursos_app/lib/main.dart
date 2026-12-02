import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'config/app_theme.dart';
import 'l10n/app_strings.dart';
import 'providers/settings_provider.dart';
import 'screens/login_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => SettingsProvider(),
      child: const CursosApp(),
    ),
  );
}

class CursosApp extends StatelessWidget {
  const CursosApp({super.key});

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsProvider>();
    final lang = settings.languageCode;

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: AppStrings.get(lang, 'appTitle'),
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: settings.themeMode,
      home: const LoginScreen(),
    );
  }
}