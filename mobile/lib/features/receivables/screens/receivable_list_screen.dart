library mobile.features.receivables.screens.receivable_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/features/receivables/providers/receivable_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class ReceivableListScreen extends StatefulWidget {
  const ReceivableListScreen({super.key});

  @override
  State<ReceivableListScreen> createState() => _ReceivableListScreenState();
}

class _ReceivableListScreenState extends State<ReceivableListScreen> {
  Future<void> _createReceivable() async {
    final saved = await showRecordForm(
      context,
      title: 'New Receivable',
      endpoint: '/api/receivable',
      fields: const [
        RecordField('paymentFrom', 'Payment from', required: true),
        RecordField('baseAmount', 'Base amount', required: true, numeric: true),
        RecordField('gstAmount', 'GST amount', numeric: true),
        RecordField('gstDeduction', 'GST deduction', numeric: true),
        RecordField('tdsDeduction', 'TDS deduction', numeric: true),
        RecordField('penaltyDeduction', 'Penalty deduction', numeric: true),
        RecordField('otherDeduction', 'Other deduction', numeric: true),
        RecordField('description', 'Description', multiline: true),
        RecordField('woNo', 'Work order number'),
        RecordField('woTitle', 'Work order title'),
        RecordField('tenderNo', 'Tender number'),
        RecordField('invoiceNo', 'Invoice number'),
        RecordField('invoiceDate', 'Invoice date (YYYY-MM-DD)'),
        RecordField('dueDate', 'Due date (YYYY-MM-DD)'),
        RecordField('vertical', 'Vertical'),
        RecordField('subVertical', 'Sub-vertical'),
        RecordField('state', 'State'),
      ],
    );
    if (saved && mounted)
      await context.read<ReceivableProvider>().loadReceivables(refresh: true);
  }

  Future<void> _openReceivable(dynamic receivable) async {
    await showRecordDetails(
      context,
      receivable.paymentFrom,
      receivable.toJson(),
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Receivable',
          endpoint: '/api/receivable',
          recordId: receivable.id,
          initialValues: {
            'paymentFrom': receivable.paymentFrom,
            'receivableAmount': receivable.amount,
            'description': receivable.description,
            'dueDate': receivable.dueDate,
            'status': receivable.status,
          },
          fields: const [
            RecordField('paymentFrom', 'Payment from', required: true),
            RecordField(
              'receivableAmount',
              'Amount',
              required: true,
              numeric: true,
            ),
            RecordField('description', 'Description', multiline: true),
            RecordField('woNo', 'Work order number'),
            RecordField('tenderNo', 'Tender number'),
            RecordField('invoiceNo', 'Invoice number'),
            RecordField('dueDate', 'Due date'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted)
          await context.read<ReceivableProvider>().loadReceivables(
            refresh: true,
          );
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'receivable',
              '/api/receivable',
              receivable.id,
            ) &&
            mounted)
          await context.read<ReceivableProvider>().loadReceivables(
            refresh: true,
          );
      },
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ReceivableProvider>().loadReceivables(refresh: true);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Receivables'),
        backgroundColor: AppTheme.receivableColor,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () => context.read<ReceivableProvider>().loadReceivables(
              refresh: true,
            ),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createReceivable,
        child: const Icon(Icons.add),
      ),
      body: Consumer<ReceivableProvider>(
        builder: (_, r, __) {
          if (r.loading && r.receivables.isEmpty) return const PageLoading();
          if (r.error != null && r.receivables.isEmpty) {
            return AppError(
              message: r.error!,
              onRetry: () => r.loadReceivables(refresh: true),
            );
          }
          if (r.receivables.isEmpty) {
            return const EmptyState(
              icon: Icons.account_balance_wallet_outlined,
              title: 'No receivables',
              subtitle: 'Receivables will appear here.',
            );
          }
          return RefreshIndicator(
            onRefresh: () => r.loadReceivables(refresh: true),
            child: ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              itemCount: r.receivables.length,
              itemBuilder: (_, i) {
                final rec = r.receivables[i];
                final statusColor = _statusColor(rec.status);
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
                    onTap: () => _openReceivable(rec),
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
                                color: AppTheme.receivableColor.withOpacity(
                                  0.12,
                                ),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.account_balance_wallet_rounded,
                                color: AppTheme.receivableColor,
                                size: 22,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                  rec.paymentFrom,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14,
                                    color: AppTheme.textPrimary,
                                  ),
                              ),
                            ),
                            Text(
                              '₹${rec.amount.toStringAsFixed(0)}',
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
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: statusColor.withOpacity(0.12),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                rec.status,
                                style: TextStyle(
                                  color: statusColor,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const Spacer(),
                            if (rec.dueDate != null) ...[
                              const Icon(
                                Icons.calendar_today_rounded,
                                size: 12,
                                color: AppTheme.textTertiary,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Due: ${DateFormatUtils.formatDate(rec.dueDate)}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: AppTheme.textTertiary,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'paid':
      case 'received':
        return AppTheme.success;
      case 'pending':
        return AppTheme.warning;
      case 'overdue':
        return AppTheme.danger;
      default:
        return AppTheme.info;
    }
  }
}
