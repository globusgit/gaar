library mobile.features.tenders.screens.tender_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/features/tenders/providers/tender_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class TenderListScreen extends StatefulWidget {
  const TenderListScreen({super.key});

  @override
  State<TenderListScreen> createState() => _TenderListScreenState();
}

class _TenderListScreenState extends State<TenderListScreen> {
  final _searchController = TextEditingController();
  final _scrollController = ScrollController();
  String _search = '';

  Future<void> _createTender() async {
    final saved = await showRecordForm(
      context,
      title: 'New Tender',
      endpoint: '/api/tender',
      fields: const [
        RecordField('tenderNo', 'Tender Number', required: true),
        RecordField(
          'description',
          'Description',
          required: true,
          multiline: true,
        ),
        RecordField('tenderDate', 'Tender Date (YYYY-MM-DD)'),
        RecordField(
          'tenderSubmissionLastDate',
          'Submission Deadline (YYYY-MM-DD)',
        ),
        RecordField('client', 'Client'),
        RecordField('tenderingDepartment', 'Department'),
        RecordField('vertical', 'Vertical'),
        RecordField('subVertical', 'Sub-Vertical'),
        RecordField('state', 'State'),
        RecordField('country', 'Country'),
        RecordField('tenderValue', 'Tender Value', numeric: true),
        RecordField('emdAmount', 'EMD Amount', numeric: true),
        RecordField('bgAmount', 'BG Amount', numeric: true),
        RecordField('documentFee', 'Document Fee', numeric: true),
        RecordField('transactionFee', 'Transaction Fee', numeric: true),
        RecordField('corpusFund', 'Corpus Fund', numeric: true),
      ],
    );
    if (saved && mounted)
      await context.read<TenderProvider>().loadTenders(refresh: true);
  }

  Future<void> _openTender(dynamic tender) async {
    final details = tender.toJson();
    await showRecordDetails(
      context,
      tender.tenderNo,
      details,
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Tender',
          endpoint: '/api/tender',
          recordId: tender.id,
          initialValues: details,
          fields: const [
            RecordField('tenderNo', 'Tender Number', required: true),
            RecordField(
              'description',
              'Description',
              required: true,
              multiline: true,
            ),
            RecordField('status', 'Status'),
            RecordField('position', 'Position (L1, L2, L3)'),
            RecordField('tenderType', 'Tender Type'),
            RecordField('preBidMeetingDate', 'Pre-Bid Date'),
            RecordField('tenderDate', 'Tender Date'),
            RecordField('tenderSubmissionLastDate', 'Submission Deadline'),
            RecordField('tenderOpeningDate', 'Opening Date'),
            RecordField('client', 'Client'),
            RecordField('tenderingDepartment', 'Department'),
            RecordField('vertical', 'Vertical'),
            RecordField('subVertical', 'Sub-Vertical'),
            RecordField('state', 'State'),
            RecordField('country', 'Country'),
            RecordField('tenderValue', 'Tender Value', numeric: true),
            RecordField('emdAmount', 'EMD Amount', numeric: true),
            RecordField('bgAmount', 'BG Amount', numeric: true),
            RecordField('documentFee', 'Document Fee', numeric: true),
            RecordField('transactionFee', 'Transaction Fee', numeric: true),
            RecordField('corpusFund', 'Corpus Fund', numeric: true),
            RecordField('owner', 'Owner'),
            RecordField('tenderManager', 'Tender Manager'),
            RecordField('remarks', 'Remarks', multiline: true),
          ],
        );
        if (saved && mounted) {
          await context.read<TenderProvider>().loadTenders(refresh: true);
        }
      },
      onDelete: () async {
        if (await deleteRecord(context, 'tender', '/api/tender', tender.id) &&
            mounted)
          await context.read<TenderProvider>().loadTenders(refresh: true);
      },
    );
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<TenderProvider>().loadTenders(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<TenderProvider>().loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Tenders'),
        backgroundColor: AppTheme.primary,
        elevation: 0,
      ),
      body: Column(
        children: [
          // Search bar in gradient header
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchController,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search tenders...',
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
                          _searchController.clear();
                          setState(() => _search = '');
                        },
                      )
                    : null,
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
          ),
          Expanded(
            child: Consumer<TenderProvider>(
              builder: (_, tender, __) {
                if (tender.loading && tender.tenders.isEmpty) {
                  return const PageLoading();
                }
                if (tender.error != null && tender.tenders.isEmpty) {
                  return AppError(
                    message: tender.error!,
                    onRetry: () => tender.loadTenders(refresh: true),
                  );
                }
                final filtered = tender.tenders
                    .where(
                      (t) =>
                          _search.isEmpty ||
                          t.tenderNo.toLowerCase().contains(
                            _search.toLowerCase(),
                          ) ||
                          t.description.toLowerCase().contains(
                            _search.toLowerCase(),
                          ),
                    )
                    .toList();
                if (filtered.isEmpty) {
                  return const EmptyState(
                    icon: Icons.description_outlined,
                    title: 'No tenders found',
                    subtitle: 'No tenders match your search.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => tender.loadTenders(refresh: true),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: filtered.length + (tender.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= filtered.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                        );
                      }
                      return _TenderCard(
                        tender: filtered[i],
                        onTap: () => _openTender(filtered[i]),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createTender,
        backgroundColor: AppTheme.primary,
        elevation: 4,
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }
}

class _TenderCard extends StatelessWidget {
  final dynamic tender;
  final VoidCallback onTap;
  const _TenderCard({required this.tender, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final statusColor = _statusColor(tender.status);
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
        onTap: onTap,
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
                      color: AppTheme.tenderColor.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.description_rounded,
                      color: AppTheme.tenderColor,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          tender.tenderNo,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 14,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        Text(
                          tender.description,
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
                  const Icon(
                    Icons.chevron_right_rounded,
                    color: AppTheme.textTertiary,
                    size: 20,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  _StatusChip(label: tender.status, color: statusColor),
                  const Spacer(),
                  Icon(
                    Icons.calendar_today_rounded,
                    size: 12,
                    color: AppTheme.textTertiary,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    DateFormatUtils.formatDate(tender.createdAt),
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
      case 'live':
        return AppTheme.success;
      case 'won':
        return AppTheme.info;
      case 'lost':
        return AppTheme.danger;
      case 'disqualified':
      case 'cancelled':
        return AppTheme.secondary;
      default:
        return AppTheme.warning;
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
