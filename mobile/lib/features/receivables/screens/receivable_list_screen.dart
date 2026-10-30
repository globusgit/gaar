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
  final _scrollController = ScrollController();

  Future<void> _createReceivable() async {
    final saved = await showRecordForm(
      context,
      title: 'New Receivable',
      endpoint: '/api/receivable',
      fields: const [
        RecordField('paymentFrom', 'Payment From', required: true),
        RecordField('baseAmount', 'Base Amount', required: true, numeric: true),
        RecordField('gstAmount', 'GST Amount', numeric: true),
        RecordField('gstDeduction', 'GST Deduction', numeric: true),
        RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
        RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
        RecordField('otherDeduction', 'Other Deduction', numeric: true),
        RecordField('description', 'Description', multiline: true),
        RecordField('woNo', 'Work Order Number'),
        RecordField('woTitle', 'Work Order Title'),
        RecordField('tenderNo', 'Tender Number'),
        RecordField('invoiceNo', 'Invoice Number'),
        RecordField('invoiceDate', 'Invoice Date (YYYY-MM-DD)'),
        RecordField('dueDate', 'Due Date (YYYY-MM-DD)'),
        RecordField('vertical', 'Vertical'),
        RecordField('subVertical', 'Sub-Vertical'),
        RecordField('state', 'State'),
      ],
    );
    if (saved && mounted)
      await context.read<ReceivableProvider>().loadReceivables(refresh: true);
  }

  Future<void> _openReceivable(dynamic receivable) async {
    final details = receivable.toJson();
    await showRecordDetails(
      context,
      receivable.paymentFrom,
      details,
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Receivable',
          endpoint: '/api/receivable',
          recordId: receivable.id,
          initialValues: details,
          fields: const [
            RecordField('paymentFrom', 'Payment From', required: true),
            RecordField(
              'receivableAmount',
              'Receivable Amount',
              required: true,
              numeric: true,
            ),
            RecordField('baseAmount', 'Base Amount', numeric: true),
            RecordField('gstAmount', 'GST Amount', numeric: true),
            RecordField('gstDeduction', 'GST Deduction', numeric: true),
            RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
            RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
            RecordField('otherDeduction', 'Other Deduction', numeric: true),
            RecordField('receivedAmount', 'Received Amount', numeric: true),
            RecordField('balanceReceivableAmount', 'Balance Amount', numeric: true),
            RecordField('description', 'Description', multiline: true),
            RecordField('woNo', 'Work Order Number'),
            RecordField('woTitle', 'Work Order Title'),
            RecordField('tenderNo', 'Tender Number'),
            RecordField('invoiceNo', 'Invoice Number'),
            RecordField('invoiceDate', 'Invoice Date'),
            RecordField('dueDate', 'Due Date'),
            RecordField('vertical', 'Vertical'),
            RecordField('subVertical', 'Sub-Vertical'),
            RecordField('state', 'State'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted) {
          await context.read<ReceivableProvider>().loadReceivables(
            refresh: true,
          );
        }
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
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ReceivableProvider>().loadReceivables(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<ReceivableProvider>().loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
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
              controller: _scrollController,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              itemCount: r.receivables.length + (r.loadingMore ? 1 : 0),
              itemBuilder: (_, i) {
                if (i >= r.receivables.length) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                  );
                }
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
