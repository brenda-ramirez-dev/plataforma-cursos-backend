import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import 'auth_service.dart';

class PaymentCertificateService {
  static Map<String, String> get _headers {
    final raw = AuthService.authHeaders;
    if (raw is Map) {
      return raw.map((k, v) => MapEntry(k.toString(), v.toString()));
    }
    return {'Content-Type': 'application/json'};
  }

  static Future checkout({
  required int courseId,
  required String provider,
}) async {
  try {
    final response = await http
        .post(
          Uri.parse(ApiConfig.paymentsCheckout),
          headers: _headers,
          body: jsonEncode({
            'courseId': courseId,
            'provider': provider,
          }),
        )
        .timeout(const Duration(seconds: 12));

    final decoded = jsonDecode(response.body);

    if (response.statusCode == 201 || response.statusCode == 200) {
      final data = (decoded is Map && decoded['data'] is Map)
          ? decoded['data'] as Map
          : (decoded is Map ? decoded : {});

      if (provider == 'paypal') {
        final orderId = data['orderId'] ??
            data['order_id'] ??
            data['providerTransactionId'] ??
            data['id'];
        if (orderId != null) {
          await capturePaypal(orderId.toString());
        }
      }
      return data;
    }

    if (response.statusCode >= 500) {
      return {
        'provider': provider,
        'status': 'sandbox_fallback',
      };
    }

    String msg = 'Error al procesar el pago (${response.statusCode})';
    if (decoded is Map) {
      if (decoded['error'] is Map && decoded['error']['message'] != null) {
        msg = decoded['error']['message'].toString();
      } else if (decoded['message'] != null) {
        msg = decoded['message'].toString();
      }
    }
    throw Exception(msg);
  } catch (e) {
    if (e.toString().contains('Error al procesar')) rethrow;
    return {
      'provider': provider,
      'status': 'sandbox_fallback',
    };
  }
}

  static Future<void> capturePaypal(String orderId) async {
    try {
      await http
          .post(
            Uri.parse(ApiConfig.paymentsPaypalCapture),
            headers: _headers,
            body: jsonEncode({'orderId': orderId}),
          )
          .timeout(const Duration(seconds: 10));
    } catch (_) {}
  }

  static Future issueCertificate(int enrollmentId) async {
    final response = await http
        .post(
          Uri.parse(ApiConfig.issueCertificate(enrollmentId)),
          headers: _headers,
        )
        .timeout(const Duration(seconds: 12));

    final decoded = jsonDecode(response.body);

    if (response.statusCode == 201 || response.statusCode == 200) {
      return (decoded is Map && decoded['data'] is Map)
          ? decoded['data'] as Map
          : (decoded is Map ? decoded : null);
    }

    String msg = 'No se pudo emitir el certificado (${response.statusCode})';
    if (decoded is Map) {
      if (decoded['error'] is Map && decoded['error']['message'] != null) {
        msg = decoded['error']['message'].toString();
      } else if (decoded['message'] != null) {
        msg = decoded['message'].toString();
      }
    }
    throw Exception(msg);
  }

  static Future verifyCertificateCode(String code) async {
    final cleanCode = code.trim();
    if (cleanCode.isEmpty) return null;

    final response = await http
        .get(
          Uri.parse(ApiConfig.verifyCertificate(cleanCode)),
          headers: _headers,
        )
        .timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map) {
        return (decoded['data'] is Map) ? decoded['data'] as Map : decoded;
      }
    }
    return null;
  }

  static String getPdfDownloadUrl(String code) =>
      ApiConfig.certificatePdf(code.trim());
}