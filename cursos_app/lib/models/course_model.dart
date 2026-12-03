class CourseModel {
  final int id;
  final Map<String, String> titles;
  final Map<String, String> descriptions;
  final double price;
  final int categoryId;
  final Map<String, String> categories;
  final String instructor;
  final int durationHours;
  final double rating;
  bool isEnrolled;
  int? enrollmentId;
  double progress;

  CourseModel({
    required this.id,
    required this.titles,
    required this.descriptions,
    required this.price,
    required this.categoryId,
    required this.categories,
    required this.instructor,
    required this.durationHours,
    required this.rating,
    this.isEnrolled = false,
    this.enrollmentId,
    this.progress = 0.0,
  });

  factory CourseModel.fromJson(Map json, {Map? categoryNamesById}) {
    final parsedId = int.tryParse('${json['id'] ?? 0}') ?? 0;
    final parsedCatId =
        int.tryParse('${json['category_id'] ?? json['categoryId'] ?? 1}') ??
            1;
    final parsedPrice = double.tryParse('${json['price'] ?? 0}') ?? 0.0;
    final rawTitle = (json['title'] ?? '').toString();
    final rawDescription = (json['description'] ?? '').toString();
    final catName = (json['category_name'] ??
            json['categoryName'] ??
            categoryNamesById?[parsedCatId] ??
            'General')
        .toString();

    return CourseModel(
      id: parsedId,
      titles: <String, String>{'es': rawTitle},
      descriptions: <String, String>{'es': rawDescription},
      price: parsedPrice,
      categoryId: parsedCatId,
      categories: <String, String>{'es': catName},
      instructor: (json['instructor'] ??
              json['instructor_name'] ??
              json['creator_name'] ??
              'Academia Tech')
          .toString(),
      durationHours: int.tryParse(
              '${json['duration_hours'] ?? json['durationHours'] ?? ''}') ??
          (12 + (parsedId % 5) * 4),
      rating: double.tryParse('${json['rating'] ?? ''}') ?? 4.8,
      isEnrolled: json['isEnrolled'] == true || json['is_enrolled'] == true,
    );
  }

  String getTitle(String lang) => titles[lang] ?? titles['es'] ?? '';

  String getDescription(String lang) =>
      descriptions[lang] ?? descriptions['es'] ?? '';

  String getCategory(String lang) =>
      categories[lang] ?? categories['es'] ?? '';

  static List<CourseModel> get mockCourses => [
        CourseModel(
          id: 1,
          titles: {
            'es': 'Desarrollo Móvil Multiplataforma con Flutter',
            'en': 'Cross-Platform Mobile Development with Flutter',
            'fr': 'Développement Mobile Multiplateforme avec Flutter',
          },
          descriptions: {
            'es':
                'Construye aplicaciones nativas con Material 3, gestión de estado con Provider, consumo de APIs REST y arquitectura limpia.',
            'en':
                'Build native apps with Material 3, state management with Provider, REST API consumption, and clean architecture.',
            'fr':
                'Créez des applications natives avec Material 3, gestion d’état avec Provider, consommation d’API REST et architecture propre.',
          },
          price: 499.00,
          categoryId: 1,
          categories: {
            'es': 'Móvil',
            'en': 'Mobile',
            'fr': 'Mobile',
          },
          instructor: 'Dra. Sofía Mendoza',
          durationHours: 24,
          rating: 4.9,
          isEnrolled: true,
          progress: 0.78,
        ),
        CourseModel(
          id: 2,
          titles: {
            'es': 'APIs REST Seguras con Node.js, Express y JWT',
            'en': 'Secure REST APIs with Node.js, Express & JWT',
            'fr': 'API REST Sécurisées avec Node.js, Express et JWT',
          },
          descriptions: {
            'es':
                'Diseña servicios escalables con PostgreSQL, Sequelize, middlewares de autenticación y documentación automatizada en Swagger.',
            'en':
                'Design scalable services with PostgreSQL, Sequelize, authentication middlewares, and automated Swagger documentation.',
            'fr':
                'Concevez des services évolutifs avec PostgreSQL, Sequelize, middlewares d’authentification et documentation Swagger.',
          },
          price: 550.00,
          categoryId: 2,
          categories: {
            'es': 'Backend',
            'en': 'Backend',
            'fr': 'Backend',
          },
          instructor: 'Ing. Carlos Navarro',
          durationHours: 20,
          rating: 4.8,
        ),
        CourseModel(
          id: 3,
          titles: {
            'es': 'Criptografía Aplicada y Certificados en Blockchain',
            'en': 'Applied Cryptography & Blockchain Certificates',
            'fr': 'Cryptographie Appliquée et Certificats Blockchain',
          },
          descriptions: {
            'es':
                'Implementa hashing SHA-256, firmas digitales y verificación inmutable de credenciales académicas mediante códigos QR.',
            'en':
                'Implement SHA-256 hashing, digital signatures, and immutable academic credential verification using QR codes.',
            'fr':
                'Implémentez le hachage SHA-256, les signatures numériques et la vérification immuable de diplômes via QR codes.',
          },
          price: 620.00,
          categoryId: 3,
          categories: {
            'es': 'Blockchain',
            'en': 'Blockchain',
            'fr': 'Blockchain',
          },
          instructor: 'Mtro. Andrés Villalobos',
          durationHours: 18,
          rating: 4.9,
        ),
        CourseModel(
          id: 4,
          titles: {
            'es': 'Analítica de Datos y Visualización con Python',
            'en': 'Data Analytics & Visualization with Python',
            'fr': 'Analyse et Visualisation de Données avec Python',
          },
          descriptions: {
            'es':
                'Procesa conjuntos de datos reales, construye indicadores clave de rendimiento y presenta métricas interactivas.',
            'en':
                'Process real datasets, build key performance indicators, and present interactive analytical metrics.',
            'fr':
                'Traitez des jeux de données réels, créez des indicateurs clés de performance et présentez des métriques interactives.',
          },
          price: 0.00,
          categoryId: 4,
          categories: {
            'es': 'Datos',
            'en': 'Data',
            'fr': 'Données',
          },
          instructor: 'Dra. Elena Ríos',
          durationHours: 15,
          rating: 4.7,
        ),
      ];
}