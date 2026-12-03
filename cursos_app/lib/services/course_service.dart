import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/course_model.dart';
import 'auth_service.dart';

class CourseService {
  static List _extractList(dynamic decoded, List<String> keys) {
    if (decoded is List) return decoded;
    if (decoded is Map) {
      final data = decoded['data'];
      if (data is List) return data;
      if (data is Map) {
        for (final key in keys) {
          if (data[key] is List) return data[key] as List;
        }
      }
      for (final key in keys) {
        if (decoded[key] is List) return decoded[key] as List;
      }
    }
    return [];
  }

  static Map<String, String> get _headers {
    final raw = AuthService.authHeaders;
    if (raw is Map) {
      return raw.map((k, v) => MapEntry(k.toString(), v.toString()));
    }
    return {'Content-Type': 'application/json'};
  }

  static Future<List<CourseModel>> fetchCourses({String lang = 'es'}) async {
    final categoryMap = {};

    try {
      final catRes = await http
          .get(Uri.parse(ApiConfig.categories), headers: _headers)
          .timeout(const Duration(seconds: 8));
      if (catRes.statusCode == 200) {
        final catList = _extractList(
          jsonDecode(catRes.body),
          ['categories', 'items'],
        );
        for (final item in catList) {
          if (item is Map) {
            final id = int.tryParse('${item['id'] ?? ''}');
            final name = item['name']?.toString();
            if (id != null && name != null && name.isNotEmpty) {
              categoryMap[id] = name;
            }
          }
        }
      }
    } catch (_) {}

    final response = await http
        .get(Uri.parse(ApiConfig.courses), headers: _headers)
        .timeout(const Duration(seconds: 10));

    if (response.statusCode != 200) {
      throw Exception('Error al cargar cursos (${response.statusCode})');
    }

    final rawCourses = _extractList(
      jsonDecode(response.body),
      ['courses', 'items'],
    );

    final courses = rawCourses
        .whereType()
        .map((item) =>
            CourseModel.fromJson(item, categoryNamesById: categoryMap))
        .toList();

    if (AuthService.token != null) {
      await _syncUserEnrollments(courses);
    }

    if (lang != 'es') {
      await applyLanguage(courses, lang);
    }

    return courses;
  }

  static Future<void> _syncUserEnrollments(List<CourseModel> courses) async {
    try {
      final res = await http
          .get(Uri.parse(ApiConfig.myEnrollments), headers: _headers)
          .timeout(const Duration(seconds: 8));

      if (res.statusCode != 200) return;

      final list = _extractList(
        jsonDecode(res.body),
        ['enrollments', 'items'],
      );

      final enrolledByCourseId = {};
      for (final item in list) {
        if (item is Map) {
          final status = (item['status'] ?? '').toString().toLowerCase();
          if (status == 'cancelled' || status == 'canceled') continue;
          final cId = int.tryParse(
              '${item['course_id'] ?? item['courseId'] ?? ''}');
          if (cId != null) {
            enrolledByCourseId[cId] = item;
          }
        }
      }

      for (final course in courses) {
        final enr = enrolledByCourseId[course.id];
        if (enr is Map) {
          course.isEnrolled = true;
          course.enrollmentId = int.tryParse('${enr['id'] ?? ''}');
          final rawProg =
              double.tryParse('${enr['progress'] ?? 0}') ?? 0.0;
          course.progress =
              rawProg > 1.0 ? (rawProg / 100.0).clamp(0.0, 1.0) : rawProg;
        }
      }
    } catch (_) {}
  }

  static Future<void> applyLanguage(
    List<CourseModel> courses,
    String lang,
  ) async {
    if (lang == 'es') return;
    await Future.wait(courses.map((course) async {
      if (course.titles.containsKey(lang)) return;
      try {
        final res = await http
            .get(
              Uri.parse(ApiConfig.courseTranslation(course.id, lang)),
              headers: _headers,
            )
            .timeout(const Duration(seconds: 6));
        if (res.statusCode == 200) {
          final decoded = jsonDecode(res.body);
          final data = (decoded is Map && decoded['data'] is Map)
              ? decoded['data'] as Map
              : (decoded is Map ? decoded : null);
          if (data != null) {
            if (data['title'] != null) {
              course.titles[lang] = data['title'].toString();
            }
            if (data['description'] != null) {
              course.descriptions[lang] = data['description'].toString();
            }
          }
        }
      } catch (_) {}
    }));
  }

  static Future<bool> enrollInCourse(CourseModel course) async {
    if (AuthService.token == null) return true;

    final response = await http
        .post(
          Uri.parse(ApiConfig.enrollments),
          headers: _headers,
          body: jsonEncode({'course_id': course.id}),
        )
        .timeout(const Duration(seconds: 10));

    if (response.statusCode == 200 ||
        response.statusCode == 201 ||
        response.statusCode == 409) {
      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map) {
          final data = decoded['data'];
          if (data is Map && data['id'] != null) {
            course.enrollmentId = int.tryParse('${data['id']}');
          }
        }
      } catch (_) {}
      course.isEnrolled = true;
      return true;
    }

    String msg = 'No se pudo completar la inscripción (${response.statusCode})';
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['error'] is Map) {
        msg = decoded['error']['message']?.toString() ?? msg;
      }
    } catch (_) {}
    throw Exception(msg);
  }

  static Future fetchAnalyticsOverview() async {
    if (AuthService.token == null) return null;
    try {
      final response = await http
          .get(Uri.parse(ApiConfig.analyticsOverview), headers: _headers)
          .timeout(const Duration(seconds: 8));

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body);
        if (decoded is Map) {
          return (decoded['data'] is Map) ? decoded['data'] as Map : decoded;
        }
      }
    } catch (_) {}
    return null;
  }
}