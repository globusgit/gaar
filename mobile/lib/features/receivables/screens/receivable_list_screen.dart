library mobile.features.receivables.screens.receivable_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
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
  final _searchCtrl = TextEditingController();
  final _scrollController = ScrollController();
  String _search = '';

  Future<void> _createReceivable() async {
    final saved = await showRecordForm(
      context,
      title: 'New Receivable',
      endpoint: '/api/receivable',
      fields: const [
        RecordField(
          'paymentFrom',
          'Payment From',
          required: true,
          entityEndpoint: '/api/client',
          optionLabelKey: 'client',
        ),
        RecordField(
          'type',
          'Receivable Type',
          required: true,
          systemListName: 'receivable type',
          staticOptions: [
            'Invoice Payment',
            'EMD Refund',
            'Document Fee Refund',
            'Security Deposit',
          ],
        ),
        RecordField('baseAmount', 'Base Amount', required: true, numeric: true),
        RecordField('gstAmount', 'GST Amount', numeric: true),
        RecordField('gstDeduction', 'GST Deduction', numeric: true),
        RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
        RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
        RecordField('otherDeduction', 'Other Deduction', numeric: true),
        RecordField('description', 'Description', multiline: true),
        RecordField(
          'woNo',
          'Work Order Number',
          entityEndpoint: '/api/work-order',
          optionLabelKey: 'woNo',
        ),
        RecordField('woTitle', 'Work Order Title'),
        RecordField(
          'tenderNo',
          'Tender Number',
          entityEndpoint: '/api/tender',
          optionLabelKey: 'tenderNo',
        ),
        RecordField('tenderDesc', 'Tender Description'),
        RecordField('invoiceNo', 'Invoice Number'),
        RecordField('invoiceDate', 'Invoice Date (YYYY-MM-DD)'),
        RecordField('dueDate', 'Due Date (YYYY-MM-DD)'),
        RecordField('vertical', 'Vertical', systemListName: 'VERTICAL'),
        RecordField('subVertical', 'Sub-Vertical', required: true),
        RecordField(
          'owner',
          'Owner',
          entityEndpoint: '/api/employee',
          optionLabelKey: 'name',
        ),
        RecordField(
          'state',
          'State',
          entityEndpoint: '/api/country-info/states?country=India',
          optionLabelKey: 'state',
        ),
      ],
    );
    if (saved && mounted) {
      await context.read<ReceivableProvider>().loadReceivables(
        refresh: true,
        search: _search,
      );
    }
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
            RecordField(
              'paymentFrom',
              'Payment From',
              required: true,
              entityEndpoint: '/api/client',
              optionLabelKey: 'client',
            ),
            RecordField(
              'type',
              'Receivable Type',
              required: true,
              systemListName: 'receivable type',
              staticOptions: [
                'Invoice Payment',
                'EMD Refund',
                'Document Fee Refund',
                'Security Deposit',
              ],
            ),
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
            RecordField(
              'balanceReceivableAmount',
              'Balance Amount',
              numeric: true,
            ),
            RecordField('description', 'Description', multiline: true),
            RecordField(
              'woNo',
              'Work Order Number',
              entityEndpoint: '/api/work-order',
              optionLabelKey: 'woNo',
            ),
            RecordField('woTitle', 'Work Order Title'),
            RecordField(
              'tenderNo',
              'Tender Number',
              entityEndpoint: '/api/tender',
              optionLabelKey: 'tenderNo',
            ),
            RecordField('tenderDesc', 'Tender Description'),
            RecordField('invoiceNo', 'Invoice Number'),
            RecordField('invoiceDate', 'Invoice Date'),
            RecordField('dueDate', 'Due Date'),
            RecordField('vertical', 'Vertical', systemListName: 'VERTICAL'),
            RecordField('subVertical', 'Sub-Vertical'),
            RecordField(
              'owner',
              'Owner',
              entityEndpoint: '/api/employee',
              optionLabelKey: 'name',
            ),
            RecordField(
              'state',
              'State',
              entityEndpoint: '/api/country-info/states?country=India',
              optionLabelKey: 'state',
            ),
            RecordField(
              'status',
              'Status',
              staticOptions: ['Pending', 'Received', 'Partial', 'Cancelled'],
            ),
          ],
        );
        if (saved && mounted) {
          await context.read<ReceivableProvider>().loadReceivables(
            refresh: true,
            search: _search,
          );
        }
      },
    );
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ReceivableProvider>().loadReceivables(
        refresh: true,
        search: _search,
      );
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

  void _onSearchChanged(String value) {
    setState(() => _search = value);
    context.read<ReceivableProvider>().loadReceivables(
      refresh: true,
      search: value,
    );
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchCtrl.dispose();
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
              search: _search,
            ),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createReceivable,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.receivableColor,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search receivables...',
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
                          _onSearchChanged('');
                        },
                      )
                    : null,
              ),
              onChanged: _onSearchChanged,
            ),
          ),
          Expanded(
            child: Consumer<ReceivableProvider>(
              builder: (_, r, __) {
                if (r.loading && r.receivables.isEmpty)
                  return const PageLoading();
                if (r.error != null && r.receivables.isEmpty) {
                  return AppError(
                    message: r.error!,
                    onRetry: () =>
                        r.loadReceivables(refresh: true, search: _search),
                  );
                }
                final list = r.receivables;
                if (list.isEmpty) {
                  return const EmptyState(
                    icon: Icons.account_balance_wallet_outlined,
                    title: 'No receivables',
                    subtitle: 'Receivables will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () =>
                      r.loadReceivables(refresh: true, search: _search),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: list.length + (r.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= list.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        );
                      }
                      final rec = list[i];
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
                                    CircleAvatar(
                                      radius: 22,
                                      backgroundColor: AppTheme.receivableColor
                                          .withValues(alpha: .12),
                                      child: const Icon(
                                        Icons.account_balance_wallet_rounded,
                                        color: AppTheme.receivableColor,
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
                                if ((rec.raw['owner']
                                        ?.toString()
                                        .trim()
                                        .isNotEmpty ??
                                    false)) ...[
                                  const SizedBox(height: 10),
                                  Row(
                                    children: [
                                      EmployeeAvatar(
                                        name: rec.raw['owner'].toString(),
                                        photo: rec.raw['ownerPhoto']
                                            ?.toString(),
                                        radius: 14,
                                      ),
                                      const SizedBox(width: 7),
                                      Expanded(
                                        child: Text(
                                          'Owner: ${rec.raw['owner']}',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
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
          ),
        ],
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
