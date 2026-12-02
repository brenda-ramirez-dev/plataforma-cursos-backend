import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../models/course_model.dart';
import '../providers/settings_provider.dart';
import 'analytics_screen.dart';
import 'catalog_screen.dart';
import 'certificates_screen.dart';
import 'login_screen.dart';

class MainShellScreen extends StatefulWidget {
  final String userEmail;

  const MainShellScreen({super.key, required this.userEmail});

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _selectedIndex = 0;
  final List<CourseModel> _courses = CourseModel.mockCourses;

  String _currentTitle(String lang) {
    switch (_selectedIndex) {
      case 0:
        return AppStrings.get(lang, 'catalogTitle');
      case 1:
        return AppStrings.get(lang, 'analyticsTitle');
      default:
        return AppStrings.get(lang, 'certificatesTitle');
    }
  }

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsProvider>();
    final lang = settings.languageCode;
    final colors = Theme.of(context).colorScheme;

    final pages = [
      CatalogScreen(
        userEmail: widget.userEmail,
        courses: _courses,
        onCourseUpdated: () => setState(() {}),
      ),
      AnalyticsScreen(courses: _courses),
      CertificatesScreen(
        userEmail: widget.userEmail,
        courses: _courses,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_currentTitle(lang)),
            Text(
              widget.userEmail,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
            ),
          ],
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.language),
            onSelected: settings.setLanguage,
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'es', child: Text('Español (ES)')),
              PopupMenuItem(value: 'en', child: Text('English (EN)')),
              PopupMenuItem(value: 'fr', child: Text('Français (FR)')),
            ],
          ),
          IconButton(
            tooltip: AppStrings.get(lang, 'darkMode'),
            icon: Icon(settings.isDarkMode ? Icons.light_mode : Icons.dark_mode),
            onPressed: () => settings.toggleTheme(!settings.isDarkMode),
          ),
          IconButton(
            tooltip: AppStrings.get(lang, 'logout'),
            icon: const Icon(Icons.logout),
            onPressed: () {
              Navigator.of(context).pushReplacement(
                MaterialPageRoute(builder: (_) => const LoginScreen()),
              );
            },
          ),
        ],
      ),
      body: IndexedStack(
        index: _selectedIndex,
        children: pages,
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) => setState(() => _selectedIndex = index),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.menu_book_outlined),
            selectedIcon: const Icon(Icons.menu_book),
            label: AppStrings.get(lang, 'navCatalog'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.bar_chart_outlined),
            selectedIcon: const Icon(Icons.bar_chart),
            label: AppStrings.get(lang, 'navAnalytics'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.workspace_premium_outlined),
            selectedIcon: const Icon(Icons.workspace_premium),
            label: AppStrings.get(lang, 'navCertificates'),
          ),
        ],
      ),
    );
  }
}