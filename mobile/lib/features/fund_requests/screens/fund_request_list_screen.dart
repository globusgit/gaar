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
  final _search = TextEditingController();
  Timer? _debounce;
  String _scope = 'mine';
  Future<void> _createFundRequest() async {
    final saved = await showRecordForm(
      context,
      title: 'New Fund Request',
      endpoint: '/api/fund-request',
      fields: const [
        RecordField('frType', 'Request type', required: true),
        RecordField('paymentType', 'Payment type'),
        RecordField('amount', 'Amount', required: true, numeric: true),
        RecordField('paymentTo', 'Pay to', required: true),
        RecordField('paymentToType', 'Payee type'),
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
        RecordField('state', 'State'),
      ],
    );
    if (saved && mounted)
      await context.read<FundRequestProvider>().loadFundRequests(refresh: true);
  }

  Future<void> _openFundRequest(dynamic request) async {
    await showRecordDetails(
      context,
      request.frNo,
      request.toJson(),
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Fund Request',
          endpoint: '/api/fund-request',
          recordId: request.id,
          initialValues: {
            'amount': request.amount,
            'description': request.description,
            'status': request.status,
          },
          fields: const [
            RecordField('frType', 'Request type'),
            RecordField('paymentType', 'Payment type'),
            RecordField('amount', 'Amount', required: true, numeric: true),
            RecordField('paymentTo', 'Pay to'),
            RecordField('description', 'Description', multiline: true),
            RecordField('woNo', 'Work order number'),
            RecordField('tenderNo', 'Tender number'),
            RecordField('dueDate', 'Due date'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted)
          await context.read<FundRequestProvider>().loadFundRequests(
            refresh: true,
          );
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'fund request',
              '/api/fund-request',
              request.id,
            ) &&
            mounted)
          await context.read<FundRequestProvider>().loadFundRequests(
            refresh: true,
          );
      },
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final provider = context.read<FundRequestProvider>();
      provider.search = _search.text;
      provider.scope = _scope;
      provider.loadFundRequests(refresh: true);
    });
  }

  @override
  void dispose() {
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
        backgroundColor: AppTheme.fundReqColor,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () {
              final provider = context.read<FundRequestProvider>();
              provider.search = _search.text;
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
      body: Consumer<FundRequestProvider>(
        builder: (_, fr, __) {
          if (fr.loading && fr.fundRequests.isEmpty) return const PageLoading();
          if (fr.error != null && fr.fundRequests.isEmpty) {
            return AppError(
              message: fr.error!,
              onRetry: () => fr.loadFundRequests(refresh: true),
            );
          }
          if (fr.fundRequests.isEmpty) {
            return Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: Column(
                    children: [
                      TextField(
                        controller: _search,
                        onChanged: _onSearchChanged,
                        style: const TextStyle(color: AppTheme.textPrimary),
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.search),
                          hintText: 'Search fund requests...',
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              value: _scope,
                              decoration: const InputDecoration(
                                labelText: 'Scope',
                                isDense: true,
                              ),
                              items: const [
                                DropdownMenuItem(
                                  value: 'all',
                                  child: Text('All'),
                                ),
                                DropdownMenuItem(
                                  value: 'mine',
                                  child: Text('Mine'),
                                ),
                              ],
                              onChanged: (value) {
                                setState(() => _scope = value ?? 'mine');
                                final provider = context.read<FundRequestProvider>();
                                provider.scope = _scope;
                                provider.loadFundRequests(refresh: true);
                              },
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Expanded(
                  child: EmptyState(
                    icon: Icons.request_quote_outlined,
                    title: 'No fund requests',
                    subtitle: 'Fund requests will appear here.',
                  ),
                ),
              ],
            );
          }
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Column(
                  children: [
                    TextField(
                      controller: _search,
                      onChanged: _onSearchChanged,
                      style: const TextStyle(color: AppTheme.textPrimary),
                      decoration: const InputDecoration(
                        prefixIcon: Icon(Icons.search),
                        hintText: 'Search fund requests...',
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            value: _scope,
                            decoration: const InputDecoration(
                              labelText: 'Scope',
                              isDense: true,
                            ),
                            items: const [
                              DropdownMenuItem(value: 'all', child: Text('All')),
                              DropdownMenuItem(value: 'mine', child: Text('Mine')),
                            ],
                            onChanged: (value) {
                              setState(() => _scope = value ?? 'mine');
                              final provider = context.read<FundRequestProvider>();
                              provider.scope = _scope;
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
                child: RefreshIndicator(
                  onRefresh: () => fr.loadFundRequests(refresh: true),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                    itemCount: fr.fundRequests.length,
                    itemBuilder: (_, i) {
                final f = fr.fundRequests[i];
                final statusColor = _statusColor(f.status);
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
                                color: AppTheme.fundReqColor.withOpacity(0.12),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.request_quote_rounded,
                                color: AppTheme.fundReqColor,
                                size: 22,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  GestureDetector(
                                    onTap: () => _openFundRequest(f),
                                    child: Text(
                                      f.frNo,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 14,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                  ),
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
      case 'approved':
      case 'authorized':
        return AppTheme.success;
      case 'pending':
        return AppTheme.warning;
      case 'rejected':
        return AppTheme.danger;
      default:
        return AppTheme.info;
    }
  }
}
