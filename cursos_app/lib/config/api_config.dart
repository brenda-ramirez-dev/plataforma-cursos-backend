class ApiConfig {
  static const String serverUrl = 'http://localhost:3000';
  static const String baseUrl = '$serverUrl/api/v1';

  // Salud del servidor
  static const String health = '$serverUrl/health';

  // Autenticación y usuarios
  static const String login = '$baseUrl/auth/login';
  static const String register = '$baseUrl/users';
  static const String profile = '$baseUrl/users/me';

  // Categorías
  static const String categories = '$baseUrl/categories';
  static const String categoriesSearch = '$baseUrl/categories/search';

  // Cursos y traducciones
  static const String courses = '$baseUrl/courses';
  static const String coursesSearch = '$baseUrl/courses/search';
  static String courseById(int id) => '$baseUrl/courses/$id';
  static String courseTranslation(int id, String lang) =>
      '$baseUrl/courses/$id/translation?lang=$lang';

  // Inscripciones y progreso
  static const String enrollments = '$baseUrl/enrollments';
  static const String myEnrollments = '$baseUrl/enrollments/me';
  static String enrollmentProgress(int id) =>
      '$baseUrl/enrollments/$id/progress';
  static String enrollmentCancel(int id) =>
      '$baseUrl/enrollments/$id/cancel';

  // Analíticas administrativas
  static const String analyticsOverview = '$baseUrl/analytics/overview';
  static const String analyticsTopCourses = '$baseUrl/analytics/top-courses';
  static const String analyticsTrends =
      '$baseUrl/analytics/enrollment-trends';

  // Pagos (Stripe / PayPal)
  static const String paymentsCheckout = '$baseUrl/payments/checkout';
  static const String paymentsPaypalCapture =
      '$baseUrl/payments/paypal/capture';
  static const String myPayments = '$baseUrl/payments/me';

  // Certificados Blockchain y QR
  static String issueCertificate(int enrollmentId) =>
      '$baseUrl/certificates/enrollment/$enrollmentId/issue';
  static String certificatePdf(String code) =>
      '$baseUrl/certificates/$code/pdf';
  static String verifyCertificate(String code) =>
      '$baseUrl/certificates/verify/$code';
}