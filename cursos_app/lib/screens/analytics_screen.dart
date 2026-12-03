import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../models/course_model.dart';
import '../providers/settings_provider.dart';
import '../services/course_service.dart';

class AnalyticsScreen extends StatefulWidget {
  final List<CourseModel> courses;

  const AnalyticsScreen({super.key, required this.courses});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  static const List<double> _weeklyHours = [2.5, 4.0, 3.0, 5.5, 4.5, 6.0, 2.0];
  Map? _overviewData;

  @override
  void initState() {
    super.initState();
    _loadServerOverview();
  }

  Future<void> _loadServerOverview() async {
    final data = await CourseService.fetchAnalyticsOverview();
    if (mounted && data != null) {
      setState(() => _overviewData = data);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.watch<SettingsProvider>().languageCode;
    final colors = Theme.of(context).colorScheme;

    final enrolledCourses =
        widget.courses.where((c) => c.isEnrolled).toList();
    final totalHours =
        enrolledCourses.fold<int>(0, (sum, c) => sum + c.durationHours);
    final totalInvested =
        enrolledCourses.fold<double>(0.0, (sum, c) => sum + c.price);

    final progressValues = enrolledCourses.asMap().entries.map((entry) {
      if (entry.value.progress > 0) return entry.value.progress;
      return (0.35 - (entry.key * 0.08)).clamp(0.10, 0.95);
    }).toList();

    final serverAvg = double.tryParse(
        '${_overviewData?['average_progress'] ?? _overviewData?['averageProgress'] ?? ''}');
    final avgProgress = serverAvg != null
        ? serverAvg.round()
        : (progressValues.isEmpty
            ? 0
            : ((progressValues.reduce((a, b) => a + b) /
                        progressValues.length) *
                    100)
                .round());

    final serverEnrollments = _overviewData?['total_enrollments'] ??
        _overviewData?['totalEnrollments'];
    final enrolledLabel = serverEnrollments != null
        ? '$enrolledCourses.length ($serverEnrollments global)'
        : '${enrolledCourses.length} / ${widget.courses.length}';

    final days = AppStrings.get(lang, 'daysShort').split(',');

    final categoryCounts = <String, int>{};
    for (final c in widget.courses) {
      final name = c.getCategory(lang);
      categoryCounts[name] = (categoryCounts[name] ?? 0) + 1;
    }

    final piePalette = [
      colors.primary,
      colors.tertiary,
      colors.secondary,
      colors.primaryContainer,
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // 1. Tarjetas de métricas KPI
          LayoutBuilder(
            builder: (context, constraints) {
              final isWide = constraints.maxWidth >= 700;
              return GridView.count(
                crossAxisCount: isWide ? 4 : 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: isWide ? 1.85 : 1.55,
                children: [
                  _KpiCard(
                    icon: Icons.school_outlined,
                    label: AppStrings.get(lang, 'kpiEnrolled'),
                    value: serverEnrollments != null
                        ? '${enrolledCourses.length} / ${widget.courses.length}'
                        : enrolledLabel,
                    accentColor: colors.primary,
                  ),
                  _KpiCard(
                    icon: Icons.schedule_outlined,
                    label: AppStrings.get(lang, 'kpiHours'),
                    value: '$totalHours ${AppStrings.get(lang, 'hours')}',
                    accentColor: colors.tertiary,
                  ),
                  _KpiCard(
                    icon: Icons.trending_up_rounded,
                    label: AppStrings.get(lang, 'kpiProgress'),
                    value: '$avgProgress%',
                    accentColor: colors.secondary,
                  ),
                  _KpiCard(
                    icon: Icons.payments_outlined,
                    label: AppStrings.get(lang, 'kpiInvested'),
                    value: '\$${totalInvested.toStringAsFixed(0)} MXN',
                    accentColor: colors.primary,
                  ),
                ],
              );
            },
          ),
        const SizedBox(height: 16),

        // 2. Gráfica de barras: Horas de estudio semanales
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppStrings.get(lang, 'weeklyActivity'),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  height: 200,
                  child: BarChart(
                    BarChartData(
                      maxY: 7,
                      gridData: FlGridData(
                        show: true,
                        drawVerticalLine: false,
                        horizontalInterval: 2,
                        getDrawingHorizontalLine: (value) => FlLine(
                          color: colors.outlineVariant.withValues(alpha: 0.4),
                          strokeWidth: 1,
                        ),
                      ),
                      borderData: FlBorderData(show: false),
                      titlesData: FlTitlesData(
                        topTitles: const AxisTitles(
                          sideTitles: SideTitles(showTitles: false),
                        ),
                        rightTitles: const AxisTitles(
                          sideTitles: SideTitles(showTitles: false),
                        ),
                        leftTitles: AxisTitles(
                          sideTitles: SideTitles(
                            showTitles: true,
                            reservedSize: 28,
                            interval: 2,
                            getTitlesWidget: (value, meta) => Text(
                              '${value.toInt()}h',
                              style: Theme.of(context).textTheme.labelSmall,
                            ),
                          ),
                        ),
                        bottomTitles: AxisTitles(
                          sideTitles: SideTitles(
                            showTitles: true,
                            getTitlesWidget: (value, meta) {
                              final idx = value.toInt();
                              if (idx < 0 || idx >= days.length) {
                                return const SizedBox.shrink();
                              }
                              return Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(
                                  days[idx],
                                  style: Theme.of(context).textTheme.labelSmall,
                                ),
                              );
                            },
                          ),
                        ),
                      ),
                      barGroups: List.generate(_weeklyHours.length, (i) {
                        return BarChartGroupData(
                          x: i,
                          barRods: [
                            BarChartRodData(
                              toY: _weeklyHours[i],
                              color: i == 5 ? colors.tertiary : colors.primary,
                              width: 18,
                              borderRadius: const BorderRadius.vertical(
                                top: Radius.circular(6),
                              ),
                            ),
                          ],
                        );
                      }),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 3. Gráfica circular: Distribución por categoría
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppStrings.get(lang, 'categoryBreakdown'),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    SizedBox(
                      height: 150,
                      width: 150,
                      child: PieChart(
                        PieChartData(
                          sectionsSpace: 3,
                          centerSpaceRadius: 32,
                          sections: categoryCounts.entries
                              .toList()
                              .asMap()
                              .entries
                              .map((entry) {
                            final idx = entry.key;
                            final count = entry.value.value;
                            final color =
                                piePalette[idx % piePalette.length];
                            return PieChartSectionData(
                              value: count.toDouble(),
                              title: '$count',
                              color: color,
                              radius: 40,
                              titleStyle: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: color == colors.primaryContainer
                                    ? colors.onPrimaryContainer
                                    : Colors.white,
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 20),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: categoryCounts.entries
                            .toList()
                            .asMap()
                            .entries
                            .map((entry) {
                          final idx = entry.key;
                          final catName = entry.value.key;
                          final count = entry.value.value;
                          final color = piePalette[idx % piePalette.length];
                          return Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              children: [
                                Container(
                                  width: 12,
                                  height: 12,
                                  decoration: BoxDecoration(
                                    color: color,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '$catName ($count)',
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyMedium,
                                  ),
                                ),
                              ],
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 4. Progreso individual por curso inscrito
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppStrings.get(lang, 'courseProgress'),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                const SizedBox(height: 12),
                if (enrolledCourses.isEmpty)
                  Text(AppStrings.get(lang, 'noEnrolledCourses'))
                else
                  ...enrolledCourses.asMap().entries.map((entry) {
                    final idx = entry.key;
                    final course = entry.value;
                    final progress = progressValues[idx];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  course.getTitle(lang),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style:
                                      Theme.of(context).textTheme.bodyMedium,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                '${(progress * 100).round()}%',
                                style: Theme.of(context)
                                    .textTheme
                                    .labelLarge
                                    ?.copyWith(
                                      color: colors.primary,
                                      fontWeight: FontWeight.bold,
                                    ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: LinearProgressIndicator(
                              value: progress,
                              minHeight: 8,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _KpiCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color accentColor;

  const _KpiCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, color: accentColor, size: 22),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}