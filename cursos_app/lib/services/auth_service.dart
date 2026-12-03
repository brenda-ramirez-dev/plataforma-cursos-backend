import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';

class AuthService {
  static String? token;
  static Map? currentUser;

  static String get userRole =>
      (currentUser?['role'] ?? 'student').toString().toLowerCase();

  static dynamic get authHeaders {
    final headers = {'Content-Type': 'application/json'};
    if (token != null) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  static Future login(String email, String password) async {
    final response = await http
        .post(
          Uri.parse(ApiConfig.login),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'email': email.trim(),
            'password': password,
          }),
        )
        .timeout(const Duration(seconds: 10));

    final decoded = jsonDecode(response.body);

    if (response.statusCode == 200 &&
        decoded is Map &&
        decoded['success'] == true) {
      final data =
          (decoded['data'] is Map) ? decoded['data'] as Map : decoded;
      token = (data['token'] ?? data['accessToken'])?.toString();
      if (data['user'] is Map) {
        currentUser = data['user'] as Map;
      }
      return data;
    }

    final errorObj = (decoded is Map) ? decoded['error'] : null;
    final message =
        (errorObj is Map ? errorObj['message']?.toString() : null) ??
            (decoded is Map ? decoded['message']?.toString() : null) ??
            'Credenciales incorrectas (${response.statusCode})';
    throw Exception(message);
  }

  static Future registerStudent(
    String name,
    String email,
    String password,
  ) async {
    final response = await http
        .post(
          Uri.parse(ApiConfig.register),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'name': name.trim(),
            'email': email.trim(),
            'password': password,
          }),
        )
        .timeout(const Duration(seconds: 10));

    if (response.statusCode == 201 ||
        response.statusCode == 200 ||
        response.statusCode == 409) {
      return;
    }

    final decoded = jsonDecode(response.body);
    final errorObj = (decoded is Map) ? decoded['error'] : null;
    final message =
        (errorObj is Map ? errorObj['message']?.toString() : null) ??
            'No se pudo registrar el alumno (${response.statusCode})';
    throw Exception(message);
  }

  static Future loginOrCreateDemoStudent() async {
    const demoEmail = 'alumno@cursoscloud.com';
    const demoPass = 'AlumnoCursos2026!';
    try {
      return await login(demoEmail, demoPass);
    } catch (_) {
      await registerStudent('Alumno Demo', demoEmail, demoPass);
      return await login(demoEmail, demoPass);
    }
  }

  static void logout() {
    token = null;
    currentUser = null;
  }
}