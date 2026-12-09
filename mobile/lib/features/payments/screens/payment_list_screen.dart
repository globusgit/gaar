import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/widgets/record_actions.dart';
import 'package:mobile/features/payments/models/payment_model.dart';
import 'package:mobile/features/payments/providers/payment_provider.dart';
import 'package:provider/provider.dart';

class PaymentListScreen extends StatefulWidget {
  const PaymentListScreen({super.key});

  @override
  State<PaymentListScreen> createState() => _PaymentListScreenState();
}

class _PaymentListScreenState extends State<PaymentListScreen> {
  static const _statuses = [
    'Pending Payment',
    'Pending',
    'Paid',
    'Partially Paid',
    'Partial',
    'Cheque Issued',
    'Cancelled',
  ];
  static const _sortFields = <String, String>{
    'createdAt': 'Newest first',
    'requestNo': 'Request number',
    'requestAmount': 'Amount',
    'dueDate': 'Due date',
    'status': 'Status',
  };

  final _searchCtrl = TextEditingController();
  Timer? _searchDebounce;
  String _search = '';
  String _status = '';
  String _sortField = 'createdAt';
  String _sortOrder = 'desc';
  int _page = 1;
  int _limit = 10;
  String? _clearingChequeId;

  Future<void> _load({bool refresh = false}) {
    if (refresh) {
      _page = 1;
    }
    return context
        .read<PaymentProvider>()
        .loadPayments(
          refresh: refresh,
          search: _search,
          status: _status,
          page: _page,
          limit: _limit,
          sortField: _sortField,
          sortOrder: _sortOrder,
        )
        .then((_) {
          if (!mounted) return;
          // sync page if provider advanced
        });
  }

  void _onSearchChanged(String value) {
    _search = value.trim();
    _searchDebounce?.cancel();
    if (_search.isNotEmpty && _search.length < 3) return;
    _searchDebounce = Timer(const Duration(milliseconds: 400), () {
      if (!mounted) return;
      setState(() => _page = 1);
      _load(refresh: true);
    });
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load(refresh: true));
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _openPayment(Payment payment) async {
    Map<String, dynamic> details = payment.toJson();
    try {
      final response = await context.read<ApiClient>().get(
        '/api/payment/${payment.id}',
      );
      final decoded = ApiResponse.decodeMap(response.body);
      final data = decoded['data'];
      if (data is Map) details = Map<String, dynamic>.from(data);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not refresh payment details: $error')),
      );
    }
    if (!mounted) return;

    final requestNo = details['requestNo']?.toString();
    final title = requestNo == null || requestNo.isEmpty
        ? payment.type
        : requestNo;
    final statusStr = (details['status'] ?? payment.status ?? '')
        .toString()
        .toLowerCase()
        .trim();
    final isPaid = statusStr == 'paid' || statusStr == 'completed';

    await showRecordDetails(
      context,
      title,
      details,
      onEdit: isPaid
          ? null
          : () async {
              final saved = await showRecordForm(
                context,
                title: 'Edit Payment',
                endpoint: '/api/payment',
                recordId: payment.id,
                initialValues: details,
                fields: const [
                  RecordField(
                    'paymentType',
                    'Payment type',
                    required: true,
                    systemListName: 'payment type',
                  ),
                  RecordField('frType', 'FR type', systemListName: 'fr type'),
                  RecordField('requestNo', 'Request number'),
                  RecordField('description', 'Description', multiline: true),
                  RecordField(
                    'paymentPriority',
                    'Priority',
                    staticOptions: ['Low', 'Medium', 'High'],
                  ),
                  RecordField(
                    'paymentTo',
                    'Payee',
                    entityEndpoint: '/api/employee',
                    optionLabelKey: 'name',
                  ),
                  RecordField(
                    'requestedBy',
                    'Requested by',
                    entityEndpoint: '/api/employee',
                    optionLabelKey: 'name',
                  ),
                  RecordField(
                    'requestAmount',
                    'Requested amount',
                    numeric: true,
                  ),
                  RecordField('paidAmount', 'Paid amount', numeric: true),
                  RecordField('balanceAmount', 'Balance amount', numeric: true),
                  RecordField('baseAmount', 'Base amount', numeric: true),
                  RecordField('gstAmount', 'GST amount', numeric: true),
                  RecordField('gstDeduction', 'GST deduction', numeric: true),
                  RecordField('tdsDeduction', 'TDS deduction', numeric: true),
                  RecordField(
                    'penaltyDeduction',
                    'Penalty deduction',
                    numeric: true,
                  ),
                  RecordField(
                    'otherDeduction',
                    'Other deduction',
                    numeric: true,
                  ),
                  RecordField('dueDate', 'Due date'),
                  RecordField('paidDate', 'Paid date'),
                  RecordField('invoiceNo', 'Invoice number'),
                  RecordField('invoiceDate', 'Invoice date'),
                  RecordField(
                    'vertical',
                    'Vertical',
                    systemListName: 'VERTICAL',
                  ),
                  RecordField('subVertical', 'Sub-vertical'),
                  RecordField(
                    'state',
                    'State',
                    entityEndpoint: '/api/country-info/states?country=India',
                    optionLabelKey: 'state',
                  ),
                  RecordField(
                    'woNo',
                    'Work order number',
                    entityEndpoint: '/api/work-order',
                    optionLabelKey: 'woNo',
                  ),
                  RecordField('woTitle', 'Work order title'),
                  RecordField(
                    'tenderNo',
                    'Tender number',
                    entityEndpoint: '/api/tender',
                    optionLabelKey: 'tenderNo',
                  ),
                  RecordField('tenderDesc', 'Tender description'),
                  RecordField(
                    'status',
                    'Status',
                    staticOptions: [
                      'Pending Payment',
                      'Pending',
                      'Paid',
                      'Partially Paid',
                      'Partial',
                      'Cheque Issued',
                      'Cancelled',
                    ],
                  ),
                ],
              );
              if (saved && mounted) await _load(refresh: true);
            },
    );
  }

  Future<void> _clearCheque(String transactionId) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Clear cheque?'),
        content: const Text(
          'The cheque amount will be counted as paid after clearance.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Clear cheque'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _clearingChequeId = transactionId);
    try {
      await context.read<ApiClient>().post(
        '/api/transaction/$transactionId/clear-cheque',
      );
      await _load(refresh: true);
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Cheque cleared.')));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _clearingChequeId = null);
    }
  }

  Future<void> _copyCsv(List<Payment> payments) async {
    const keys = [
      ('Request No', 'requestNo'),
      ('Description', 'description'),
      ('Amount', 'requestAmount'),
      ('Paid Amount', 'paidAmount'),
      ('Balance', 'balanceAmount'),
      ('Due Date', 'dueDate'),
      ('Priority', 'paymentPriority'),
      ('Invoice No.', 'invoiceNo'),
      ('Payment To', 'paymentTo'),
      ('Status', 'status'),
      ('Approved', 'isApproved'),
      ('Authorized', 'isAuthorized'),
      ('Requested By', 'requestedBy'),
    ];
    String cell(dynamic value) =>
        '"${(value?.toString() ?? '').replaceAll('"', '""')}"';
    final lines = <String>[
      keys.map((field) => cell(field.$1)).join(','),
      ...payments.map(
        (payment) => keys.map((field) => cell(payment.raw[field.$2])).join(','),
      ),
    ];
    await Clipboard.setData(ClipboardData(text: lines.join('\n')));
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Current payments copied as CSV.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Payments'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(
            onPressed: () => _load(refresh: true),
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            onPressed: () => _copyCsv(context.read<PaymentProvider>().payments),
            tooltip: 'Copy page as CSV',
            icon: const Icon(Icons.file_download_outlined),
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
            child: Column(
              children: [
                TextField(
                  controller: _searchCtrl,
                  style: const TextStyle(color: Colors.white),
                  decoration: InputDecoration(
                    hintText: 'Search payments (min. 3 characters)…',
                    hintStyle: TextStyle(
                      color: Colors.white.withValues(alpha: .72),
                    ),
                    prefixIcon: Icon(
                      Icons.search,
                      color: Colors.white.withValues(alpha: .85),
                    ),
                    filled: true,
                    fillColor: Colors.white.withValues(alpha: .14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    suffixIcon: _search.isEmpty
                        ? null
                        : IconButton(
                            onPressed: () {
                              _searchCtrl.clear();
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
                        initialValue: _status,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Status',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withValues(alpha: .14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                        items: [
                          const DropdownMenuItem(
                            value: '',
                            child: Text('All statuses'),
                          ),
                          ..._statuses.map(
                            (value) => DropdownMenuItem(
                              value: value,
                              child: Text(value),
                            ),
                          ),
                        ],
                        onChanged: (value) {
                          setState(() {
                            _status = value ?? '';
                            _page = 1;
                          });
                          _load(refresh: true);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _sortField,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Sort by',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withValues(alpha: .14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                        items: _sortFields.entries
                            .map(
                              (entry) => DropdownMenuItem(
                                value: entry.key,
                                child: Text(entry.value),
                              ),
                            )
                            .toList(),
                        onChanged: (value) {
                          if (value == null) return;
                          setState(() {
                            _sortField = value;
                            _sortOrder = value == 'createdAt' ? 'desc' : 'asc';
                            _page = 1;
                          });
                          _load(refresh: true);
                        },
                      ),
                    ),
                    IconButton(
                      tooltip: _sortOrder == 'asc' ? 'Ascending' : 'Descending',
                      onPressed: () {
                        setState(() {
                          _sortOrder = _sortOrder == 'asc' ? 'desc' : 'asc';
                          _page = 1;
                        });
                        _load(refresh: true);
                      },
                      icon: Icon(
                        _sortOrder == 'asc'
                            ? Icons.arrow_upward
                            : Icons.arrow_downward,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: Consumer<PaymentProvider>(
              builder: (context, provider, _) {
                if (provider.loading && provider.payments.isEmpty) {
                  return const PageLoading();
                }
                if (provider.error != null && provider.payments.isEmpty) {
                  return AppError(
                    message: provider.error!,
                    onRetry: () => _load(refresh: true),
                  );
                }
                if (provider.payments.isEmpty) {
                  return const EmptyState(
                    icon: Icons.payments_outlined,
                    title: 'No payments found',
                    subtitle: 'Try changing the search or status filter.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => _load(refresh: true),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                    itemCount: provider.payments.length + 1,
                    itemBuilder: (context, index) {
                      if (index == provider.payments.length) {
                        final totalPages = (provider.total / _limit)
                            .ceil()
                            .clamp(1, 1 << 30);
                        return Padding(
                          padding: const EdgeInsets.only(top: 10),
                          child: Column(
                            children: [
                              Text(
                                '${provider.total} payments · Page $_page of $totalPages',
                                style: const TextStyle(
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  IconButton(
                                    onPressed: _page > 1 && !provider.loading
                                        ? () {
                                            setState(() => _page--);
                                            _load(refresh: true);
                                          }
                                        : null,
                                    icon: const Icon(Icons.chevron_left),
                                  ),
                                  DropdownButton<int>(
                                    value: _limit,
                                    items: const [10, 25, 50]
                                        .map(
                                          (value) => DropdownMenuItem(
                                            value: value,
                                            child: Text('$value / page'),
                                          ),
                                        )
                                        .toList(),
                                    onChanged: (value) {
                                      if (value != null) {
                                        setState(() {
                                          _limit = value;
                                          _page = 1;
                                        });
                                        _load(refresh: true);
                                      }
                                    },
                                  ),
                                  IconButton(
                                    onPressed:
                                        _page < totalPages && !provider.loading
                                        ? () {
                                            setState(() => _page++);
                                            _load(refresh: true);
                                          }
                                        : null,
                                    icon: const Icon(Icons.chevron_right),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        );
                      }
                      final payment = provider.payments[index];
                      return _PaymentCard(
                        payment: payment,
                        onTap: () => _openPayment(payment),
                        onClearCheque:
                            payment.raw['pendingChequeTransactionId'] is String
                            ? () => _clearCheque(
                                payment.raw['pendingChequeTransactionId']
                                    as String,
                              )
                            : null,
                        clearing:
                            _clearingChequeId ==
                            payment.raw['pendingChequeTransactionId'],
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
}

class _PaymentCard extends StatelessWidget {
  const _PaymentCard({
    required this.payment,
    required this.onTap,
    this.onClearCheque,
    this.clearing = false,
  });
  final Payment payment;
  final VoidCallback onTap;
  final VoidCallback? onClearCheque;
  final bool clearing;

  String _text(String key, [String fallback = '—']) {
    final value = payment.raw[key];
    if (value == null || value.toString().isEmpty) return fallback;
    return value.toString();
  }

  @override
  Widget build(BuildContext context) {
    final statusColor = switch (payment.status.toLowerCase()) {
      'paid' || 'completed' => AppTheme.success,
      'partially paid' || 'partial' || 'cheque issued' => AppTheme.warning,
      // Pending payments are shown in red (they used to fall back to blue).
      'pending payment' ||
      'pending' ||
      'failed' ||
      'rejected' ||
      'cancelled' => AppTheme.danger,
      _ => AppTheme.info,
    };
    final amount = NumberFormat('#,##0.##', 'en_IN').format(payment.amount);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.divider),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: .03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        // Neutral brand colour (not green) so the icon is never
                        // mistaken for a "paid" indicator; status is shown by the chip.
                        decoration: BoxDecoration(
                          color: AppTheme.accent.withValues(alpha: .12),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.request_quote_rounded,
                          color: AppTheme.accent,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _text('requestNo', payment.type),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                                color: AppTheme.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              _text('description', payment.type),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '₹$amount',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      _StatusChip(label: payment.status, color: statusColor),
                      if (payment.raw['paymentTo'] != null &&
                          payment.raw['paymentTo'].toString().trim().isNotEmpty)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (payment.raw['paymentToIsPerson'] == true) ...[
                              EmployeeAvatar(
                                name: payment.raw['paymentTo'].toString(),
                                photo: payment.raw['paymentToPhoto']
                                    ?.toString(),
                                radius: 10,
                              ),
                              const SizedBox(width: 5),
                            ],
                            Text(
                              'To: ${_text('paymentTo')}',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          ],
                        )
                      else
                        Text(
                          'To: ${_text('paymentTo')}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      Text(
                        'Due: ${DateFormatUtils.formatDate(_text('dueDate', ''))}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppTheme.textTertiary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Priority: ${_text('paymentPriority', _text('priority'))}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ),
                      Text(
                        'Invoice: ${_text('invoiceNo')}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  Row(
                    children: [
                      if (payment.raw['requestedBy'] != null &&
                          payment.raw['requestedBy'].toString().isNotEmpty &&
                          payment.raw['requestedBy'].toString() != '—') ...[
                        EmployeeAvatar(
                          name: payment.raw['requestedBy'].toString(),
                          photo: payment.raw['requestedByPhoto']?.toString(),
                          radius: 10,
                        ),
                        const SizedBox(width: 6),
                      ],
                      Expanded(
                        child: Text(
                          'Requested by: ${_text('requestedBy')}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ),
                      Text(
                        'Paid ₹${NumberFormat('#,##0.##', 'en_IN').format(payment.paidAmount)}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    'Created ${DateFormatUtils.formatDate(payment.createdAt)}',
                    style: const TextStyle(
                      fontSize: 10,
                      color: AppTheme.textTertiary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (onClearCheque != null)
            Align(
              alignment: Alignment.centerRight,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                child: TextButton.icon(
                  onPressed: clearing ? null : onClearCheque,
                  icon: clearing
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.verified_outlined),
                  label: Text(clearing ? 'Clearing…' : 'Clear cheque'),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, required this.color});
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: color.withValues(alpha: .12),
      borderRadius: BorderRadius.circular(8),
    ),
    child: Text(
      label,
      style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
    ),
  );
}