import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../l10n/app_strings.dart';
import '../models/course_model.dart';
import '../providers/settings_provider.dart';
import '../services/auth_service.dart';
import '../services/course_service.dart';
import 'payment_screen.dart';

class CatalogScreen extends StatefulWidget {
  final String userEmail;
  final List<CourseModel> courses;
  final VoidCallback onCourseUpdated;

  const CatalogScreen({
    super.key,
    required this.userEmail,
    required this.courses,
    required this.onCourseUpdated,
  });

  @override
  State<CatalogScreen> createState() => _CatalogScreenState();
}

class _CatalogScreenState extends State<CatalogScreen> {
  String _searchQuery = '';
  int? _selectedCategoryId;
  bool _isLoadingCourses = false;
  String _lastLoadedLang = 'es';

  @override
  void initState() {
    super.initState();
    _loadRealCourses();
  }

  Future<void> _loadRealCourses() async {
    if (_isLoadingCourses) return;
    setState(() => _isLoadingCourses = true);
    final lang = context.read<SettingsProvider>().languageCode;
    _lastLoadedLang = lang;

    try {
      final fetched = await CourseService.fetchCourses(lang: lang);
      if (!mounted) return;
      if (fetched.isNotEmpty) {
        widget.courses
          ..clear()
          ..addAll(fetched);
        widget.onCourseUpdated();
      }
    } catch (_) {
      // Conserva los cursos en memoria si el servidor no responde
    } finally {
      if (mounted) {
        setState(() => _isLoadingCourses = false);
      }
    }
  }

  Future<void> _syncLanguageIfNeeded(String lang) async {
    if (lang == _lastLoadedLang) return;
    _lastLoadedLang = lang;
    await CourseService.applyLanguage(widget.courses, lang);
    if (mounted) setState(() {});
  }

  IconData _categoryIcon(int categoryId) {
    switch (categoryId) {
      case 1:
        return Icons.phone_android_rounded;
      case 2:
        return Icons.dns_rounded;
      case 3:
        return Icons.token_rounded;
      default:
        return Icons.insights_rounded;
    }
  }

  List<MapEntry<int?, String>> _buildCategoryFilters(String lang) {
    final seenIds = <int>{};
    final items = <MapEntry<int?, String>>[
      MapEntry(null, AppStrings.get(lang, 'allCategories')),
    ];
    for (final course in widget.courses) {
      if (seenIds.add(course.categoryId)) {
        items.add(MapEntry(course.categoryId, course.getCategory(lang)));
      }
    }
    return items;
  }

  List<CourseModel> _getFilteredCourses(String lang) {
    return widget.courses.where((course) {
      final matchesCategory = _selectedCategoryId == null ||
          course.categoryId == _selectedCategoryId;
      final q = _searchQuery.toLowerCase();
      final matchesText = course.getTitle(lang).toLowerCase().contains(q) ||
          course.instructor.toLowerCase().contains(q);
      return matchesCategory && matchesText;
    }).toList();
  }

  Future<void> _completeEnrollment(CourseModel course, String lang) async {
    try {
      await CourseService.enrollInCourse(course);
      if (!mounted) return;
      setState(() => course.isEnrolled = true);
      widget.onCourseUpdated();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            '${AppStrings.get(lang, 'enrollConfirm')}: ${course.getTitle(lang)}',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
    }
  }

  void _showCourseDetail(CourseModel course, String lang) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        final colors = Theme.of(ctx).colorScheme;
        return Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: AppTheme.categoryGradient(course.categoryId),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: [
                    Icon(
                      _categoryIcon(course.categoryId),
                      color: Colors.white,
                      size: 32,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            course.getCategory(lang).toUpperCase(),
                            style: const TextStyle(
                              color: Color(0xFF38BDF8),
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            course.getTitle(lang),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Text(course.getDescription(lang)),
              const SizedBox(height: 16),
              Row(
                children: [
                  Icon(Icons.person_outline, size: 18, color: colors.primary),
                  const SizedBox(width: 6),
                  Text(
                    '${AppStrings.get(lang, 'instructor')}: ${course.instructor}',
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Icon(Icons.schedule, size: 18, color: colors.primary),
                  const SizedBox(width: 6),
                  Text(
                    '${AppStrings.get(lang, 'duration')}: ${course.durationHours} ${AppStrings.get(lang, 'hours')}',
                  ),
                ],
              ),
              const SizedBox(height: 24),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: course.isEnrolled
                    ? null
                    : () async {
                        Navigator.pop(ctx);

                        if (AuthService.token != null && AuthService.userRole != 'student') {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(
        lang == 'en'
            ? 'Only student accounts can enroll in courses.'
            : lang == 'fr'
                ? 'Seuls les comptes étudiants peuvent s’inscrire.'
                : 'Solo las cuentas con rol alumno pueden inscribirse a cursos.',
      ),
      backgroundColor: Theme.of(context).colorScheme.error,
    ),
  );
  return;
}
                        if (course.price == 0) {
                          await _completeEnrollment(course, lang);
                          return;
                        }

                        final paid = await Navigator.of(context).push<bool>(
                          MaterialPageRoute(
                            builder: (_) => PaymentScreen(
                              course: course,
                              userEmail: widget.userEmail,
                            ),
                          ),
                        );

                        if (paid == true && mounted) {
                          final activeLang =
                              context.read<SettingsProvider>().languageCode;
                          await _completeEnrollment(course, activeLang);
                        }
                      },
                icon: Icon(
                  course.isEnrolled
                      ? Icons.check_circle
                      : Icons.rocket_launch_outlined,
                ),
                label: Text(
                  course.isEnrolled
                      ? AppStrings.get(lang, 'enrolled')
                      : '${AppStrings.get(lang, 'enroll')} • ${course.price == 0 ? AppStrings.get(lang, 'free') : '\$${course.price.toStringAsFixed(0)} MXN'}',
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.watch<SettingsProvider>().languageCode;
    _syncLanguageIfNeeded(lang);
    final colors = Theme.of(context).colorScheme;
    final categoryFilters = _buildCategoryFilters(lang);
    final results = _getFilteredCourses(lang);
    final enrolledCount = widget.courses.where((c) => c.isEnrolled).length;
    final ratio = widget.courses.isEmpty
        ? 0.0
        : enrolledCount / widget.courses.length;

    return Column(
      children: [
        if (_isLoadingCourses) const LinearProgressIndicator(minHeight: 3),

        // Banner de progreso general estilo Academia Tech
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: AppTheme.heroGradient,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.auto_graph_rounded,
                      color: Color(0xFF38BDF8),
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      AppStrings.get(lang, 'learningBannerTitle'),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 15,
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        '$enrolledCount / ${widget.courses.length}',
                        style: const TextStyle(
                          color: Color(0xFF38BDF8),
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '$enrolledCount ${AppStrings.get(lang, 'learningBannerSub')}',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.8),
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 10),
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: LinearProgressIndicator(
                    value: ratio,
                    minHeight: 6,
                    backgroundColor: Colors.white.withValues(alpha: 0.2),
                    valueColor: const AlwaysStoppedAnimation<Color>(
                      Color(0xFF38BDF8),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        // Buscador y chips de categoría
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            onChanged: (value) => setState(() => _searchQuery = value),
            decoration: InputDecoration(
              hintText: AppStrings.get(lang, 'searchHint'),
              prefixIcon: const Icon(Icons.search),
            ),
          ),
        ),
        SizedBox(
          height: 42,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: categoryFilters.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, index) {
              final entry = categoryFilters[index];
              return FilterChip(
                label: Text(entry.value),
                selected: _selectedCategoryId == entry.key,
                onSelected: (_) =>
                    setState(() => _selectedCategoryId = entry.key),
              );
            },
          ),
        ),
        const SizedBox(height: 8),

        // Lista de tarjetas modernas con banner de categoría
        Expanded(
          child: results.isEmpty
              ? Center(child: Text(AppStrings.get(lang, 'noResults')))
              : RefreshIndicator(
                  onRefresh: _loadRealCourses,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                    itemCount: results.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 14),
                    itemBuilder: (_, index) {
                      final course = results[index];
                      return Card(
                        clipBehavior: Clip.antiAlias,
                        child: InkWell(
                          onTap: () => _showCourseDetail(course, lang),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                height: 76,
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 16),
                                decoration: BoxDecoration(
                                  gradient: AppTheme.categoryGradient(
                                      course.categoryId),
                                ),
                                child: Stack(
                                  alignment: Alignment.centerLeft,
                                  children: [
                                    Positioned(
                                      right: -8,
                                      bottom: -10,
                                      child: Icon(
                                        _categoryIcon(course.categoryId),
                                        size: 74,
                                        color: Colors.white
                                            .withValues(alpha: 0.14),
                                      ),
                                    ),
                                    Row(
                                      children: [
                                        Container(
                                          padding:
                                              const EdgeInsets.symmetric(
                                            horizontal: 10,
                                            vertical: 5,
                                          ),
                                          decoration: BoxDecoration(
                                            color: Colors.white
                                                .withValues(alpha: 0.16),
                                            borderRadius:
                                                BorderRadius.circular(10),
                                          ),
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Icon(
                                                _categoryIcon(
                                                    course.categoryId),
                                                size: 14,
                                                color:
                                                    const Color(0xFF38BDF8),
                                              ),
                                              const SizedBox(width: 6),
                                              Text(
                                                course.getCategory(lang),
                                                style: const TextStyle(
                                                  color: Colors.white,
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.bold,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        const Spacer(),
                                        Container(
                                          padding:
                                              const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 4,
                                          ),
                                          decoration: BoxDecoration(
                                            color: Colors.black
                                                .withValues(alpha: 0.25),
                                            borderRadius:
                                                BorderRadius.circular(10),
                                          ),
                                          child: Row(
                                            children: [
                                              const Icon(
                                                Icons.star_rounded,
                                                size: 16,
                                                color: Colors.amber,
                                              ),
                                              const SizedBox(width: 4),
                                              Text(
                                                course.rating
                                                    .toStringAsFixed(1),
                                                style: const TextStyle(
                                                  color: Colors.white,
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.bold,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.all(16),
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      course.getTitle(lang),
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleMedium
                                          ?.copyWith(
                                              fontWeight: FontWeight.bold),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      '${course.instructor} • ${course.durationHours} ${AppStrings.get(lang, 'hours')}',
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodySmall
                                          ?.copyWith(
                                            color: colors.onSurfaceVariant,
                                          ),
                                    ),
                                    const SizedBox(height: 14),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          course.price == 0
                                              ? AppStrings.get(lang, 'free')
                                              : '\$${course.price.toStringAsFixed(2)} MXN',
                                          style: Theme.of(context)
                                              .textTheme
                                              .titleMedium
                                              ?.copyWith(
                                                color: colors.primary,
                                                fontWeight: FontWeight.bold,
                                              ),
                                        ),
                                        Container(
                                          padding:
                                              const EdgeInsets.symmetric(
                                            horizontal: 12,
                                            vertical: 6,
                                          ),
                                          decoration: BoxDecoration(
                                            color: course.isEnrolled
                                                ? colors.secondaryContainer
                                                : colors.primaryContainer,
                                            borderRadius:
                                                BorderRadius.circular(12),
                                          ),
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Icon(
                                                course.isEnrolled
                                                    ? Icons
                                                        .check_circle_rounded
                                                    : Icons
                                                        .arrow_forward_rounded,
                                                size: 16,
                                                color: course.isEnrolled
                                                    ? colors
                                                        .onSecondaryContainer
                                                    : colors
                                                        .onPrimaryContainer,
                                              ),
                                              const SizedBox(width: 6),
                                              Text(
                                                course.isEnrolled
                                                    ? AppStrings.get(
                                                        lang, 'enrolled')
                                                    : AppStrings.get(
                                                        lang, 'enroll'),
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.bold,
                                                  color: course.isEnrolled
                                                      ? colors
                                                          .onSecondaryContainer
                                                      : colors
                                                          .onPrimaryContainer,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
        ),
      ],
    );
  }
}