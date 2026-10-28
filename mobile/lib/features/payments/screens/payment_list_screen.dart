library mobile.features.payments.screens.payment_list_screen;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/features/payments/providers/payment_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class PaymentListScreen extends StatefulWidget {
  const PaymentListScreen({super.key});

  @override
  State<PaymentListScreen> createState() => _PaymentListScreenState();
}

class _PaymentListScreenState extends State<PaymentListScreen> {
  final _searchCtrl = TextEditingController();
  String _search = '';

  Future<void> _createPayment() async {
    final saved = await showRecordForm(
      context,
      title: 'New Payment',
      endpoint: '/api/payment',
      fields: const [
        RecordField('paymentType', 'Payment type', required: true),
        RecordField('requestAmount', 'Amount', required: true, numeric: true),
        RecordField('paymentTo', 'Payee'),
        RecordField(
          'description',
          'Description',
          required: true,
          multiline: true,
        ),
        RecordField('woNo', 'Work order number'),
        RecordField('woTitle', 'Work order title'),
        RecordField('tenderNo', 'Tender number'),
        RecordField('vertical', 'Vertical'),
        RecordField('subVertical', 'Sub-vertical'),
        RecordField('paymentPriority', 'Priority'),
        RecordField('dueDate', 'Due date (YYYY-MM-DD)'),
        RecordField('state', 'State'),
      ],
    );
    if (saved && mounted)
      await context.read<PaymentProvider>().loadPayments(refresh: true);
  }

  Future<void> _openPayment(dynamic payment) async {
    final initial = {
      'paymentType': payment.type,
      'requestAmount': payment.amount,
      'paidAmount': payment.paidAmount,
      'paymentTo': payment.paidTo,
      'description': payment.description,
      'woNo': payment.woNo,
      'tenderNo': payment.tenderNo,
      'status': payment.status,
    };
    await showRecordDetails(
      context,
      payment.type,
      payment.toJson(),
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Payment',
          endpoint: '/api/payment',
          recordId: payment.id,
          initialValues: initial,
          fields: const [
            RecordField('paymentType', 'Payment type', required: true),
            RecordField(
              'requestAmount',
              'Requested amount',
              required: true,
              numeric: true,
            ),
            RecordField('paidAmount', 'Paid amount', numeric: true),
            RecordField('paymentTo', 'Payee'),
            RecordField('description', 'Description', multiline: true),
            RecordField('woNo', 'Work order number'),
            RecordField('tenderNo', 'Tender number'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted)
          await context.read<PaymentProvider>().loadPayments(refresh: true);
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'payment',
              '/api/payment',
              payment.id,
              collectionId: true,
            ) &&
            mounted)
          await context.read<PaymentProvider>().loadPayments(refresh: true);
      },
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<PaymentProvider>().loadPayments(refresh: true);
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        title: const Text('Payments'),
        backgroundColor: AppTheme.primary,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () =>
                context.read<PaymentProvider>().loadPayments(refresh: true),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createPayment,
        icon: const Icon(Icons.add),
        label: const Text('New payment'),
      ),
      body: Column(
        children: [
          // Search bar
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search payments...',
                hintStyle: TextStyle(color: Colors.white.withOpacity(0.6)),
                prefixIcon: Icon(
                  Icons.search,
                  color: Colors.white.withOpacity(0.7),
                ),
                filled: true,
                fillColor: Colors.white.withOpacity(0.15),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 12),
                suffixIcon: _search.isNotEmpty
                    ? IconButton(
                        icon: Icon(
                          Icons.clear,
                          color: Colors.white.withOpacity(0.7),
                        ),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _search = '');
                        },
                      )
                    : null,
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
          ),
          Expanded(
            child: Consumer<PaymentProvider>(
              builder: (_, p, __) {
                if (p.loading && p.payments.isEmpty) return const PageLoading();
                if (p.error != null && p.payments.isEmpty) {
                  return AppError(
                    message: p.error!,
                    onRetry: () => p.loadPayments(refresh: true),
                  );
                }
                final filtered = p.payments
                    .where(
                      (pay) =>
                          _search.isEmpty ||
                          (pay.type.toLowerCase().contains(
                            _search.toLowerCase(),
                          )) ||
                          (pay.paidTo ?? '').toLowerCase().contains(
                            _search.toLowerCase(),
                          ),
                    )
                    .toList();
                if (filtered.isEmpty) {
                  return const EmptyState(
                    icon: Icons.payments_outlined,
                    title: 'No payments',
                    subtitle: 'Payments will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => p.loadPayments(refresh: true),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: filtered.length,
                    itemBuilder: (_, i) => _PaymentCard(payment: filtered[i]),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentCard extends StatelessWidget {
  final dynamic payment;
  const _PaymentCard({required this.payment});

  @override
  Widget build(BuildContext context) {
    final statusColor = _statusColor(payment.status);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.divider, width: 1),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => context
            .findAncestorStateOfType<_PaymentListScreenState>()
            ?._openPayment(payment),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: AppTheme.paymentColor.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.payments_rounded,
                      color: AppTheme.paymentColor,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          payment.type,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 14,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        if ((payment.paidTo ?? '').isNotEmpty)
                          Text(
                            payment.paidTo!,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppTheme.textSecondary,
                            ),
                          ),
                      ],
                    ),
                  ),
                  Text(
                    '₹${payment.amount.toStringAsFixed(0)}',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  _StatusChip(label: payment.status, color: statusColor),
                  const Spacer(),
                  Icon(
                    Icons.calendar_today_rounded,
                    size: 12,
                    color: AppTheme.textTertiary,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    DateFormatUtils.formatDate(payment.createdAt),
                    style: const TextStyle(
                      fontSize: 11,
                      color: AppTheme.textTertiary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'paid':
      case 'completed':
        return AppTheme.success;
      case 'pending':
        return AppTheme.warning;
      case 'failed':
      case 'rejected':
        return AppTheme.danger;
      default:
        return AppTheme.info;
    }
  }
}

class _StatusChip extends StatelessWidget {
  final String label;
  final Color color;
  const _StatusChip({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
