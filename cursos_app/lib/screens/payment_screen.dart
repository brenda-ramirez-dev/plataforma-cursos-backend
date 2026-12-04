import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../models/course_model.dart';
import '../providers/settings_provider.dart';
import '../services/payment_certificate_service.dart';

class PaymentScreen extends StatefulWidget {
  final CourseModel course;
  final String userEmail;

  const PaymentScreen({
    super.key,
    required this.course,
    required this.userEmail,
  });

  @override
  State<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends State<PaymentScreen> {
  String _selectedGateway = 'stripe';
  final _formKey = GlobalKey<FormState>();
  final _holderController = TextEditingController();
  final _cardController = TextEditingController();
  final _expiryController = TextEditingController();
  final _cvvController = TextEditingController();
  bool _isProcessing = false;

  @override
  void dispose() {
    _holderController.dispose();
    _cardController.dispose();
    _expiryController.dispose();
    _cvvController.dispose();
    super.dispose();
  }

  void _fillSandboxCard() {
    _holderController.text = 'Julia Vanessa Cortes';
    _cardController.text = '4242 4242 4242 4242';
    _expiryController.text = '12/29';
    _cvvController.text = '123';
  }

  String _generateFallbackTxId() {
    final randomCode = 100000 + Random().nextInt(900000);
    return _selectedGateway == 'stripe'
        ? 'pi_3Sandbox_$randomCode'
        : 'PAYID-SANDBOX-$randomCode';
  }

  Future<void> _processPayment(String lang) async {
    if (_selectedGateway == 'stripe' && !_formKey.currentState!.validate()) {
      return;
    }

    setState(() => _isProcessing = true);

    try {
      final paymentData = await PaymentCertificateService.checkout(
        courseId: widget.course.id,
        provider: _selectedGateway,
      );

      if (!mounted) return;
      setState(() => _isProcessing = false);

      final txId = (paymentData['providerTransactionId'] ??
              paymentData['provider_transaction_id'] ??
              paymentData['transactionId'] ??
              paymentData['id'] ??
              _generateFallbackTxId())
          .toString();

      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (dialogCtx) {
          final colors = Theme.of(dialogCtx).colorScheme;
          return AlertDialog(
            icon: Icon(Icons.check_circle_rounded,
                size: 52, color: colors.primary),
            title: Text(AppStrings.get(lang, 'paymentSuccess')),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.course.getTitle(lang),
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),
                Text(
                  '${AppStrings.get(lang, 'gatewayUsed')}: ${_selectedGateway.toUpperCase()}',
                ),
                const SizedBox(height: 4),
                Text(
                  '${AppStrings.get(lang, 'totalToPay')}: \$${widget.course.price.toStringAsFixed(2)} MXN',
                ),
                const SizedBox(height: 4),
                Text(
                  '${AppStrings.get(lang, 'transactionId')}: $txId',
                  style: Theme.of(dialogCtx).textTheme.bodySmall,
                ),
              ],
            ),
            actions: [
              FilledButton(
                onPressed: () {
                  Navigator.of(dialogCtx).pop();
                  Navigator.of(context).pop(true);
                },
                child: Text(AppStrings.get(lang, 'backToCatalog')),
              ),
            ],
          );
        },
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _isProcessing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsProvider>();
    final lang = settings.languageCode;
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(AppStrings.get(lang, 'checkoutTitle')),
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
        ],
      ),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppStrings.get(lang, 'orderSummary'),
                          style:
                              Theme.of(context).textTheme.labelLarge?.copyWith(
                                    color: colors.primary,
                                    fontWeight: FontWeight.bold,
                                  ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          widget.course.getTitle(lang),
                          style: Theme.of(context)
                              .textTheme
                              .titleMedium
                              ?.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${widget.course.instructor} • ${widget.course.durationHours} ${AppStrings.get(lang, 'hours')}',
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: colors.onSurfaceVariant,
                                  ),
                        ),
                        const Divider(height: 24),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              AppStrings.get(lang, 'totalToPay'),
                              style: Theme.of(context).textTheme.titleSmall,
                            ),
                            Text(
                              '\$${widget.course.price.toStringAsFixed(2)} MXN',
                              style: Theme.of(context)
                                  .textTheme
                                  .titleLarge
                                  ?.copyWith(
                                    color: colors.primary,
                                    fontWeight: FontWeight.bold,
                                  ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                Text(
                  AppStrings.get(lang, 'paymentMethod'),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                const SizedBox(height: 10),
                Card(
                  child: Column(
                    children: [
                      RadioListTile<String>(
                        value: 'stripe',
                        groupValue: _selectedGateway,
                        onChanged: (val) =>
                            setState(() => _selectedGateway = val!),
                        secondary: const Icon(Icons.credit_card),
                        title: Text(AppStrings.get(lang, 'stripeLabel')),
                        subtitle: Text(AppStrings.get(lang, 'stripeDesc')),
                      ),
                      const Divider(height: 1),
                      RadioListTile<String>(
                        value: 'paypal',
                        groupValue: _selectedGateway,
                        onChanged: (val) =>
                            setState(() => _selectedGateway = val!),
                        secondary:
                            const Icon(Icons.account_balance_wallet_outlined),
                        title: Text(AppStrings.get(lang, 'paypalLabel')),
                        subtitle: Text(AppStrings.get(lang, 'paypalDesc')),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                if (_selectedGateway == 'stripe')
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Align(
                              alignment: Alignment.centerRight,
                              child: TextButton.icon(
                                onPressed: _fillSandboxCard,
                                icon: const Icon(Icons.auto_fix_high, size: 18),
                                label:
                                    Text(AppStrings.get(lang, 'fillTestCard')),
                              ),
                            ),
                            TextFormField(
                              controller: _holderController,
                              decoration: InputDecoration(
                                labelText: AppStrings.get(lang, 'cardHolder'),
                                prefixIcon: const Icon(Icons.person_outline),
                              ),
                              validator: (v) => (v == null || v.trim().isEmpty)
                                  ? AppStrings.get(lang, 'requiredField')
                                  : null,
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _cardController,
                              keyboardType: TextInputType.number,
                              decoration: InputDecoration(
                                labelText: AppStrings.get(lang, 'cardNumber'),
                                prefixIcon: const Icon(Icons.credit_card),
                              ),
                              validator: (v) {
                                final digits = (v ?? '').replaceAll(' ', '');
                                if (digits.length < 16) {
                                  return AppStrings.get(lang, 'invalidCard');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _expiryController,
                                    decoration: InputDecoration(
                                      labelText:
                                          AppStrings.get(lang, 'expiryDate'),
                                    ),
                                    validator: (v) =>
                                        (v == null || v.trim().isEmpty)
                                            ? AppStrings.get(
                                                lang, 'requiredField')
                                            : null,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: TextFormField(
                                    controller: _cvvController,
                                    obscureText: true,
                                    keyboardType: TextInputType.number,
                                    decoration: InputDecoration(
                                      labelText: AppStrings.get(lang, 'cvv'),
                                    ),
                                    validator: (v) =>
                                        (v == null || v.length < 3)
                                            ? AppStrings.get(
                                                lang, 'requiredField')
                                            : null,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  )
                else
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(Icons.verified_user_outlined,
                                  color: colors.primary),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  '${AppStrings.get(lang, 'paypalAccount')}: ${widget.userEmail}',
                                  style: const TextStyle(
                                      fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            AppStrings.get(lang, 'paypalNote'),
                            style: Theme.of(context)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(
                                  color: colors.onSurfaceVariant,
                                ),
                          ),
                        ],
                      ),
                    ),
                  ),
                const SizedBox(height: 24),
                FilledButton.icon(
                  onPressed: _isProcessing ? null : () => _processPayment(lang),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  icon: _isProcessing
                      ? const SizedBox(
                          height: 18,
                          width: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.lock_outline),
                  label: Text(
                    _isProcessing
                        ? AppStrings.get(lang, 'processingPayment')
                        : '${AppStrings.get(lang, 'confirmPayment')} (\$${widget.course.price.toStringAsFixed(0)} MXN)',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}