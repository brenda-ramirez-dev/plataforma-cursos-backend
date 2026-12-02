import 'course_model.dart';

class CertificateModel {
  final String id;
  final int courseId;
  final Map<String, String> courseTitles;
  final String studentEmail;
  final String issueDate;
  final String sha256Hash;
  final String network;
  final int blockNumber;

  const CertificateModel({
    required this.id,
    required this.courseId,
    required this.courseTitles,
    required this.studentEmail,
    required this.issueDate,
    required this.sha256Hash,
    required this.network,
    required this.blockNumber,
  });

  String getCourseTitle(String lang) =>
      courseTitles[lang] ?? courseTitles['es'] ?? '';

  factory CertificateModel.fromJson(Map<String, dynamic> json) {
    final title = json['course_title']?.toString() ?? 'Curso Certificado';
    return CertificateModel(
      id: json['id']?.toString() ?? 'CERT-001',
      courseId: (json['course_id'] as num?)?.toInt() ?? 1,
      courseTitles: {'es': title, 'en': title, 'fr': title},
      studentEmail: json['student_email']?.toString() ?? '',
      issueDate: json['issue_date']?.toString() ?? '2026-11-30',
      sha256Hash: json['sha256_hash']?.toString() ?? '',
      network: json['network']?.toString() ?? 'Polygon Amoy Testnet',
      blockNumber: (json['block_number'] as num?)?.toInt() ?? 14892010,
    );
  }

  static List<CertificateModel> buildFromCourses({
    required List<CourseModel> courses,
    required String studentEmail,
  }) {
    const sampleHashes = [
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      '7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451',
      '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    ];

    final enrolled = courses.where((c) => c.isEnrolled).toList();
    return enrolled.asMap().entries.map((entry) {
      final idx = entry.key;
      final course = entry.value;
      return CertificateModel(
        id: 'CERT-2026-00${course.id}',
        courseId: course.id,
        courseTitles: course.titles,
        studentEmail: studentEmail,
        issueDate: '30/11/2026',
        sha256Hash: sampleHashes[idx % sampleHashes.length],
        network: 'Polygon Amoy Testnet',
        blockNumber: 14892010 + (course.id * 137),
      );
    }).toList();
  }
}