library mobile.features.fund_requests.screens.fund_request_list_screen;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/fund_requests/providers/fund_request_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class FundRequestListScreen extends StatefulWidget {
  const FundRequestListScreen({super.key});

  @override
  State<FundRequestListScreen> createState() => _FundRequestListScreenState();
}

class _FundRequestListScreenState extends State<FundRequestListScreen> {
  final _scrollController = ScrollController();
  final _search = TextEditingController();
  Timer? _debounce;
  String _scope = 'all';
  String _status = '';

  Future<void> _createFundRequest() async {
    final saved = await showRecordForm(
      context,
      title: 'New Fund Request',
      endpoint: '/api/fund-request',
      fields: const [
        RecordField('frType', 'Request type', required: true),
        RecordField('paymentType', 'Payment type', required: true),
        RecordField('amount', 'Gross Amount', required: true, numeric: true),
        RecordField('baseAmount', 'Base Amount', numeric: true),
        RecordField('gstAmount', 'GST Amount', numeric: true),
        RecordField('gstDeduction', 'GST Deduction', numeric: true),
        RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
        RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
        RecordField('otherDeduction', 'Other Deduction', numeric: true),
        RecordField('paymentTo', 'Pay to', required: true),
        RecordField('paymentToType', 'Payee type (Employee / Client)'),
        RecordField('paymentPriority', 'Priority (Low / Medium / High)'),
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
        RecordField('dueDate', 'Due date (YYYY-MM-DD)'),
        RecordField('invoiceNo', 'Invoice number'),
        RecordField('invoiceDate', 'Invoice date (YYYY-MM-DD)'),
        RecordField('state', 'State'),
        RecordField('bgMaturityDate', 'BG Maturity Date (YYYY-MM-DD)'),
      ],
    );
    if (saved && mounted) {
      await context.read<FundRequestProvider>().loadFundRequests(refresh: true);
    }
  }

  Future<void> _openFundRequest(dynamic request) async {
    final details = request.toJson();
    await showRecordDetails(
      context,
      request.frNo,
      details,
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Fund Request',
          endpoint: '/api/fund-request',
          recordId: request.id,
          initialValues: details,
          fields: const [
            RecordField('frType', 'Request type'),
            RecordField('paymentType', 'Payment type'),
            RecordField('amount', 'Gross Amount', required: true, numeric: true),
            RecordField('baseAmount', 'Base Amount', numeric: true),
            RecordField('gstAmount', 'GST Amount', numeric: true),
            RecordField('gstDeduction', 'GST Deduction', numeric: true),
            RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
            RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
            RecordField('otherDeduction', 'Other Deduction', numeric: true),
            RecordField('paymentTo', 'Pay to'),
            RecordField('paymentToType', 'Payee type'),
            RecordField('paymentPriority', 'Priority'),
            RecordField('description', 'Description', multiline: true),
            RecordField('woNo', 'Work order number'),
            RecordField('tenderNo', 'Tender number'),
            RecordField('dueDate', 'Due date'),
            RecordField('invoiceNo', 'Invoice number'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted) {
          await context.read<FundRequestProvider>().loadFundRequests(
            refresh: true,
          );
        }
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'fund request',
              '/api/fund-request',
              request.id,
            ) &&
            mounted) {
          await context.read<FundRequestProvider>().loadFundRequests(
            refresh: true,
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
      final provider = context.read<FundRequestProvider>();
      provider.search = _search.text;
      provider.status = _status;
      provider.scope = _scope;
      provider.loadFundRequests(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<FundRequestProvider>().loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      final provider = context.read<FundRequestProvider>();
      provider.search = value;
      provider.loadFundRequests(refresh: true);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Fund Requests'),
        backgroundColor: AppTheme.primary,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () {
              final provider = context.read<FundRequestProvider>();
              provider.search = _search.text;
              provider.status = _status;
              provider.scope = _scope;
              provider.loadFundRequests(refresh: true);
            },
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createFundRequest,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Column(
              children: [
                TextField(
                  controller: _search,
                  style: const TextStyle(color: Colors.white),
                  decoration: InputDecoration(
                    hintText: 'Search FR No, description, payee...',
                    hintStyle: TextStyle(
                      color: Colors.white.withOpacity(0.7),
                    ),
                    prefixIcon: Icon(
                      Icons.search,
                      color: Colors.white.withOpacity(0.85),
                    ),
                    filled: true,
                    fillColor: Colors.white.withOpacity(0.14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    suffixIcon: _search.text.isEmpty
                        ? null
                        : IconButton(
                            onPressed: () {
                              _search.clear();
                              _onSearchChanged('');
                            },
                            icon: const Icon(Icons.clear, color: Colors.white),
                          ),
                  ),
                  onChanged: _onSearchChanged,
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _scope,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Scope',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withOpacity(0.14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(color: Colors.white),
                        items: const [
                          DropdownMenuItem(
                            value: 'all',
                            child: Text('All Requests'),
                          ),
                          DropdownMenuItem(
                            value: 'mine',
                            child: Text('My Requests'),
                          ),
                        ],
                        onChanged: (value) {
                          if (value == null) return;
                          setState(() => _scope = value);
                          final provider = context.read<FundRequestProvider>();
                          provider.scope = value;
                          provider.loadFundRequests(refresh: true);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _status,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Status',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withOpacity(0.14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(color: Colors.white),
                        items: const [
                          DropdownMenuItem(
                            value: '',
                            child: Text('All Statuses'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Approval',
                            child: Text('Pending Approval'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Authorization',
                            child: Text('Pending Auth'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Payment',
                            child: Text('Pending Payment'),
                          ),
                          DropdownMenuItem(
                            value: 'Authorized',
                            child: Text('Authorized'),
                          ),
                          DropdownMenuItem(
                            value: 'Rejected',
                            child: Text('Rejected'),
                          ),
                        ],
                        onChanged: (value) {
                          setState(() => _status = value ?? '');
                          final provider = context.read<FundRequestProvider>();
                          provider.status = _status;
                          provider.loadFundRequests(refresh: true);
                        },
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: Consumer<FundRequestProvider>(
              builder: (_, fr, __) {
                if (fr.loading && fr.fundRequests.isEmpty) {
                  return const PageLoading();
                }
                if (fr.error != null && fr.fundRequests.isEmpty) {
                  return AppError(
                    message: fr.error!,
                    onRetry: () => fr.loadFundRequests(refresh: true),
                  );
                }
                if (fr.fundRequests.isEmpty) {
                  return const EmptyState(
                    icon: Icons.request_quote_outlined,
                    title: 'No fund requests found',
                    subtitle: 'Try changing your search or filter options.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => fr.loadFundRequests(refresh: true),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: fr.fundRequests.length + (fr.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= fr.fundRequests.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        );
                      }
                      final f = fr.fundRequests[i];
                      final statusColor = _statusColor(f.status);
                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        decoration: BoxDecoration(
                          color: AppTheme.surface,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppTheme.divider, width: 1),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0x0A0F172A),
                              blurRadius: 8,
                              offset: Offset(0, 2),
                            ),
                          ],
                        ),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () => _openFundRequest(f),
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
                                        color: AppTheme.primary.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: const Icon(
                                        Icons.request_quote_rounded,
                                        color: AppTheme.primary,
                                        size: 22,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            f.frNo,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 14,
                                              color: AppTheme.textPrimary,
                                            ),
                                          ),
                                          if (f.description.isNotEmpty)
                                            Text(
                                              f.description,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 12,
                                                color: AppTheme.textSecondary,
                                              ),
                                            ),
                                        ],
                                      ),
                                    ),
                                    Text(
                                      '₹${f.amount.toStringAsFixed(0)}',
                                      style: const TextStyle(
                                        fontSize: 15,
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
                                        f.status,
                                        style: TextStyle(
                                          color: statusColor,
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                    const Spacer(),
                                    Icon(
                                      f.isAuthorized
                                          ? Icons.verified_rounded
                                          : Icons.pending_rounded,
                                      size: 16,
                                      color: f.isAuthorized
                                          ? AppTheme.success
                                          : AppTheme.textTertiary,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      f.isAuthorized ? 'Authorized' : 'Pending Auth',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: f.isAuthorized
                                            ? AppTheme.success
                                            : AppTheme.textTertiary,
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
    final s = status.toLowerCase();
    if (s.contains('approved') || s.contains('authorized')) {
      return AppTheme.success;
    }
    if (s.contains('pending')) {
      return AppTheme.warning;
    }
    if (s.contains('rejected')) {
      return AppTheme.danger;
    }
    return AppTheme.info;
  }
}
