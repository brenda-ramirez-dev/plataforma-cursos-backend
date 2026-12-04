import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';
import '../config/app_theme.dart';
import '../l10n/app_strings.dart';
import '../models/certificate_model.dart';
import '../models/course_model.dart';
import '../providers/settings_provider.dart';
import '../services/payment_certificate_service.dart';

class CertificatesScreen extends StatefulWidget {
  final String userEmail;
  final List<CourseModel> courses;

  const CertificatesScreen({
    super.key,
    required this.userEmail,
    required this.courses,
  });

  @override
  State<CertificatesScreen> createState() => _CertificatesScreenState();
}

class _CertificatesScreenState extends State<CertificatesScreen> {
  final Map<int, Map> _issuedByCourseId = {};
  int? _issuingCourseId;

  Future<void> _issueRealCertificate(CourseModel course, String lang) async {
    final enrId = course.enrollmentId;
    if (enrId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
              'Primero debes tener una inscripción activa en el servidor.'),
        ),
      );
      return;
    }

    setState(() => _issuingCourseId = course.id);
    try {
      final data = await PaymentCertificateService.issueCertificate(enrId);
      if (!mounted) return;
      if (data != null) {
        setState(() => _issuedByCourseId[course.id] = data);
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            lang == 'en'
                ? 'Certificate issued on Blockchain!'
                : lang == 'fr'
                    ? 'Certificat émis sur la Blockchain !'
                    : '¡Certificado emitido en Blockchain correctamente!',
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
    } finally {
      if (mounted) setState(() => _issuingCourseId = null);
    }
  }

  Future<void> _shareCertificate(
    CertificateModel cert,
    String lang,
  ) async {
    final pdfUrl = PaymentCertificateService.getPdfDownloadUrl(cert.id);
    final text = '${AppStrings.get(lang, 'shareMessage')}\n'
        '🎓 ${cert.getCourseTitle(lang)}\n'
        '🆔 ${cert.id}\n'
        '🔗 ${cert.network} (Block #${cert.blockNumber})\n'
        '🔐 SHA-256: ${cert.sha256Hash}\n'
        '📄 PDF: $pdfUrl';

    await SharePlus.instance.share(
      ShareParams(
        text: text,
        subject: cert.getCourseTitle(lang),
      ),
    );
  }

  void _openQrValidator(
    BuildContext context,
    List<CertificateModel> certificates,
    String lang,
  ) {
    final hashController = TextEditingController();

    Future<void> validateInput(String rawValue) async {
      final clean = rawValue.trim();
      if (clean.isEmpty) return;

      final serverMatch =
          await PaymentCertificateService.verifyCertificateCode(clean);

      final localMatch = certificates.where(
        (c) =>
            c.sha256Hash.toLowerCase() == clean.toLowerCase() ||
            c.id.toLowerCase() == clean.toLowerCase() ||
            clean.toLowerCase().contains(c.sha256Hash.toLowerCase()),
      );

      if (!context.mounted) return;
      Navigator.of(context).pop();

      showDialog<void>(
        context: context,
        builder: (dialogCtx) {
          final colors = Theme.of(dialogCtx).colorScheme;
          final foundLocal = localMatch.isNotEmpty ? localMatch.first : null;
          final isValid = serverMatch != null || foundLocal != null;

          return AlertDialog(
            icon: Icon(
              isValid ? Icons.verified_rounded : Icons.error_outline,
              size: 52,
              color: isValid ? colors.primary : colors.error,
            ),
            title: Text(
              isValid
                  ? AppStrings.get(lang, 'certValidTitle')
                  : AppStrings.get(lang, 'certInvalidTitle'),
            ),
            content: isValid
                ? Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        (serverMatch?['courseTitle'] ??
                                serverMatch?['course_title'] ??
                                foundLocal?.getCourseTitle(lang) ??
                                'Certificado Verificado')
                            .toString(),
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '${AppStrings.get(lang, 'issuedTo')}: ${serverMatch?['studentEmail'] ?? serverMatch?['student_email'] ?? foundLocal?.studentEmail ?? widget.userEmail}',
                      ),
                      Text(
                        'Código: ${serverMatch?['code'] ?? foundLocal?.id ?? clean}',
                      ),
                      Text(
                        '${foundLocal?.network ?? 'Polygon Amoy Testnet'} • #${foundLocal?.blockNumber ?? 14892147}',
                      ),
                    ],
                  )
                : Text(AppStrings.get(lang, 'certInvalidDesc')),
            actions: [
              FilledButton(
                onPressed: () => Navigator.of(dialogCtx).pop(),
                child: Text(AppStrings.get(lang, 'close')),
              ),
            ],
          );
        },
      );
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetCtx) {
        return Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            24 + MediaQuery.of(sheetCtx).viewInsets.bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                AppStrings.get(lang, 'verifyTitle'),
                style: Theme.of(sheetCtx).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
              ),
              const SizedBox(height: 6),
              Text(
                AppStrings.get(lang, 'verifySubtitle'),
                style: Theme.of(sheetCtx).textTheme.bodySmall,
              ),
              const SizedBox(height: 16),
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: SizedBox(
                  height: 180,
                  child: MobileScanner(
                    errorBuilder: (ctx, error) {
                      return Container(
                        color: Theme.of(ctx)
                            .colorScheme
                            .surfaceContainerHighest,
                        alignment: Alignment.center,
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.qr_code_scanner, size: 40),
                            const SizedBox(height: 8),
                            Text(
                              error.errorDetails?.message ??
                                  'Camera preview unavailable',
                              textAlign: TextAlign.center,
                              style: Theme.of(ctx).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      );
                    },
                    onDetect: (capture) {
                      final code = capture.barcodes.firstOrNull?.rawValue;
                      if (code != null && code.isNotEmpty) {
                        validateInput(code);
                      }
                    },
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: hashController,
                decoration: InputDecoration(
                  hintText: AppStrings.get(lang, 'hashInputHint'),
                  prefixIcon: const Icon(Icons.tag),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: certificates.isEmpty
                          ? null
                          : () => validateInput(certificates.first.id),
                      icon: const Icon(Icons.qr_code_2),
                      label: Text(AppStrings.get(lang, 'simulateScanBtn')),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () => validateInput(hashController.text),
                    child: Text(AppStrings.get(lang, 'verifyHashBtn')),
                  ),
                ],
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
    final colors = Theme.of(context).colorScheme;
    final enrolledCourses =
        widget.courses.where((c) => c.isEnrolled).toList();
    final baseCerts = CertificateModel.buildFromCourses(
      courses: widget.courses,
      studentEmail: widget.userEmail,
    );

    final certificates = baseCerts.map((base) {
      final serverCert = _issuedByCourseId[base.courseId];
      if (serverCert == null) return base;
      return CertificateModel(
        id: (serverCert['code'] ?? serverCert['id'] ?? base.id).toString(),
        courseId: base.courseId,
        courseTitles: base.courseTitles,
        studentEmail: base.studentEmail,
        issueDate: (serverCert['issuedAt'] ??
                serverCert['issued_at'] ??
                base.issueDate)
            .toString()
            .split('T')
            .first,
        sha256Hash: (serverCert['hash'] ??
                serverCert['sha256Hash'] ??
                serverCert['sha256_hash'] ??
                base.sha256Hash)
            .toString(),
        network: (serverCert['network'] ?? base.network).toString(),
        blockNumber: int.tryParse(
                '${serverCert['blockNumber'] ?? serverCert['block_number'] ?? ''}') ??
            base.blockNumber,
      );
    }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${certificates.length} ${AppStrings.get(lang, 'navCertificates')}',
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: colors.onSurfaceVariant,
                      fontWeight: FontWeight.w600,
                    ),
              ),
              FilledButton.tonalIcon(
                onPressed: () =>
                    _openQrValidator(context, certificates, lang),
                icon: const Icon(Icons.qr_code_scanner),
                label: Text(AppStrings.get(lang, 'scanQrBtn')),
              ),
            ],
          ),
        ),
        Expanded(
          child: certificates.isEmpty
              ? Center(child: Text(AppStrings.get(lang, 'noEnrolledCourses')))
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: certificates.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 16),
                  itemBuilder: (_, index) {
                    final cert = certificates[index];
                    final course = enrolledCourses[index];
                    final isIssuedOnServer =
                        _issuedByCourseId.containsKey(course.id);

                    return Card(
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 12,
                            ),
                            decoration: BoxDecoration(
                              gradient: AppTheme.heroGradient,
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.verified_rounded,
                                  size: 18,
                                  color: Color(0xFF38BDF8),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  AppStrings.get(lang, 'verifiedOnChain'),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const Spacer(),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color:
                                        Colors.white.withValues(alpha: 0.14),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    cert.id,
                                    style: const TextStyle(
                                      color: Color(0xFF38BDF8),
                                      fontSize: 11,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            cert.getCourseTitle(lang),
                                            style: Theme.of(context)
                                                .textTheme
                                                .titleMedium
                                                ?.copyWith(
                                                  fontWeight: FontWeight.bold,
                                                ),
                                          ),
                                          const SizedBox(height: 8),
                                          Text(
                                            '${AppStrings.get(lang, 'issuedTo')}: ${cert.studentEmail}',
                                            style: Theme.of(context)
                                                .textTheme
                                                .bodySmall,
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            '${AppStrings.get(lang, 'issueDate')}: ${cert.issueDate}',
                                            style: Theme.of(context)
                                                .textTheme
                                                .bodySmall,
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            '${cert.network} • ${AppStrings.get(lang, 'blockNumber')} #${cert.blockNumber}',
                                            style: Theme.of(context)
                                                .textTheme
                                                .bodySmall
                                                ?.copyWith(
                                                  color: colors.primary,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    _HashQrBadge(
                                      hash: cert.sha256Hash,
                                      foreground: const Color(0xFF0F172A),
                                      background: Colors.white,
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 14),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 8,
                                  ),
                                  decoration: BoxDecoration(
                                    color: colors.surfaceContainerHighest,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        Icons.fingerprint,
                                        size: 18,
                                        color: colors.primary,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          'SHA-256: ${cert.sha256Hash}',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: Theme.of(context)
                                              .textTheme
                                              .labelSmall
                                              ?.copyWith(
                                                  fontFamily: 'monospace'),
                                        ),
                                      ),
                                      IconButton(
                                        visualDensity: VisualDensity.compact,
                                        tooltip:
                                            AppStrings.get(lang, 'copyHash'),
                                        icon:
                                            const Icon(Icons.copy, size: 16),
                                        onPressed: () {
                                          Clipboard.setData(
                                            ClipboardData(
                                              text: cert.sha256Hash,
                                            ),
                                          );
                                          ScaffoldMessenger.of(context)
                                              .showSnackBar(
                                            SnackBar(
                                              content: Text(
                                                AppStrings.get(
                                                  lang,
                                                  'hashCopied',
                                                ),
                                              ),
                                            ),
                                          );
                                        },
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Wrap(
                                  alignment: WrapAlignment.end,
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    if (!isIssuedOnServer)
                                      OutlinedButton.icon(
                                        onPressed: _issuingCourseId ==
                                                course.id
                                            ? null
                                            : () => _issueRealCertificate(
                                                course, lang),
                                        icon: _issuingCourseId == course.id
                                            ? const SizedBox(
                                                width: 14,
                                                height: 14,
                                                child:
                                                    CircularProgressIndicator(
                                                        strokeWidth: 2),
                                              )
                                            : const Icon(
                                                Icons.token_outlined,
                                                size: 18),
                                        label: Text(
                                          lang == 'en'
                                              ? 'Issue on Chain'
                                              : lang == 'fr'
                                                  ? 'Émettre sur chaîne'
                                                  : 'Emitir en Blockchain',
                                        ),
                                      ),
                                    FilledButton.icon(
                                      onPressed: () =>
                                          _shareCertificate(cert, lang),
                                      icon: const Icon(
                                        Icons.share_outlined,
                                        size: 18,
                                      ),
                                      label: Text(
                                        AppStrings.get(
                                            lang, 'shareAchievement'),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _HashQrBadge extends StatelessWidget {
  final String hash;
  final Color foreground;
  final Color background;

  const _HashQrBadge({
    required this.hash,
    required this.foreground,
    required this.background,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 78,
      height: 78,
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFCBD5E1)),
      ),
      child: CustomPaint(
        painter: _DeterministicQrPainter(hash: hash, color: foreground),
      ),
    );
  }
}

class _DeterministicQrPainter extends CustomPainter {
  final String hash;
  final Color color;

  const _DeterministicQrPainter({required this.hash, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    const grid = 9;
    final cell = size.width / grid;
    final paint = Paint()..color = color;

    void drawFinder(int gx, int gy) {
      for (int r = 0; r < 3; r++) {
        for (int c = 0; c < 3; c++) {
          final isBorder = r == 0 || r == 2 || c == 0 || c == 2;
          final isCenter = r == 1 && c == 1;
          if (isBorder || isCenter) {
            canvas.drawRect(
              Rect.fromLTWH((gx + c) * cell, (gy + r) * cell, cell, cell),
              paint,
            );
          }
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(grid - 3, 0);
    drawFinder(0, grid - 3);

    int charIndex = 0;
    for (int r = 0; r < grid; r++) {
      for (int c = 0; c < grid; c++) {
        final inTopLeft = r < 3 && c < 3;
        final inTopRight = r < 3 && c >= grid - 3;
        final inBottomLeft = r >= grid - 3 && c < 3;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        final code = hash.codeUnitAt(charIndex % hash.length);
        charIndex++;
        if (code % 2 == 0) {
          canvas.drawRect(
            Rect.fromLTWH(c * cell, r * cell, cell, cell),
            paint,
          );
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DeterministicQrPainter oldDelegate) =>
      oldDelegate.hash != hash || oldDelegate.color != color;
}