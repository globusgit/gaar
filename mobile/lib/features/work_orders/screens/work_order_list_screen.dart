library mobile.features.work_orders.screens.work_order_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/work_orders/providers/work_order_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class WorkOrderListScreen extends StatefulWidget {
  const WorkOrderListScreen({super.key});

  @override
  State<WorkOrderListScreen> createState() => _WorkOrderListScreenState();
}

class _WorkOrderListScreenState extends State<WorkOrderListScreen> {
  final _searchCtrl = TextEditingController();
  final _scrollController = ScrollController();
  String _search = '';

  Future<void> _createWorkOrder() async {
    final saved = await showRecordForm(
      context,
      title: 'New Work Order',
      endpoint: '/api/work-order',
      fields: const [
        RecordField('woNo', 'Work Order Number', required: true),
        RecordField('woTitle', 'Title', required: true),
        RecordField('tenderNo', 'Tender Number'),
        RecordField('woDate', 'Work Order Date (YYYY-MM-DD)'),
        RecordField('woType', 'Work Order Type'),
        RecordField('vertical', 'Vertical'),
        RecordField('subVertical', 'Sub-Vertical'),
        RecordField('client', 'Client'),
        RecordField('woValue', 'Value', numeric: true),
        RecordField('bgAmount', 'BG Amount', numeric: true),
        RecordField('projectCompletionDate', 'Completion Date (YYYY-MM-DD)'),
        RecordField('state', 'State'),
        RecordField('country', 'Country'),
      ],
    );
    if (saved && mounted)
      await context.read<WorkOrderProvider>().loadWorkOrders(refresh: true);
  }

  Future<void> _openWorkOrder(dynamic order) async {
    final details = order.toJson();
    await showRecordDetails(
      context,
      order.woNo,
      details,
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Work Order',
          endpoint: '/api/work-order',
          recordId: order.id,
          initialValues: details,
          fields: const [
            RecordField('woNo', 'Work Order Number', required: true),
            RecordField('woTitle', 'Title', required: true),
            RecordField('tenderNo', 'Tender Number'),
            RecordField('tenderDesc', 'Tender Description'),
            RecordField('woDate', 'Work Order Date'),
            RecordField('woType', 'Work Order Type'),
            RecordField('vertical', 'Vertical'),
            RecordField('subVertical', 'Sub-Vertical'),
            RecordField('client', 'Client'),
            RecordField('woValue', 'Value', numeric: true),
            RecordField('bgAmount', 'BG Amount', numeric: true),
            RecordField('bgMaturityDate', 'BG Maturity Date'),
            RecordField('bgReceivedStatus', 'BG Status'),
            RecordField('actualStartDate', 'Start Date'),
            RecordField('projectCompletionDate', 'Completion Date'),
            RecordField('state', 'State'),
            RecordField('country', 'Country'),
            RecordField('projectManager', 'Project Manager'),
            RecordField('scm', 'SCM'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted) {
          await context.read<WorkOrderProvider>().loadWorkOrders(refresh: true);
        }
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'work order',
              '/api/work-order',
              order.id,
            ) &&
            mounted)
          await context.read<WorkOrderProvider>().loadWorkOrders(refresh: true);
      },
    );
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<WorkOrderProvider>().loadWorkOrders(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<WorkOrderProvider>().loadMore();
    }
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
        title: const Text('Work Orders'),
        backgroundColor: AppTheme.workOrderColor,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () =>
                context.read<WorkOrderProvider>().loadWorkOrders(refresh: true),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createWorkOrder,
        child: const Icon(Icons.add),
        backgroundColor: AppTheme.workOrderColor,
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.workOrderColor,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search work orders...',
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
            child: Consumer<WorkOrderProvider>(
              builder: (_, wo, __) {
                if (wo.loading && wo.workOrders.isEmpty)
                  return const PageLoading();
                if (wo.error != null && wo.workOrders.isEmpty) {
                  return AppError(
                    message: wo.error!,
                    onRetry: () => wo.loadWorkOrders(refresh: true),
                  );
                }
                final filtered = wo.workOrders
                    .where(
                      (w) =>
                          _search.isEmpty ||
                          w.woNo.toLowerCase().contains(
                            _search.toLowerCase(),
                          ) ||
                          w.title.toLowerCase().contains(_search.toLowerCase()),
                    )
                    .toList();
                if (filtered.isEmpty) {
                  return const EmptyState(
                    icon: Icons.work_outline_rounded,
                    title: 'No work orders',
                    subtitle: 'Work orders will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => wo.loadWorkOrders(refresh: true),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: filtered.length + (wo.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= filtered.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                        );
                      }
                      final w = filtered[i];
                      final statusColor = _statusColor(w.status);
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
                          onTap: () => _openWorkOrder(w),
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
                                        color: AppTheme.workOrderColor
                                            .withOpacity(0.12),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: const Icon(
                                        Icons.work_outline_rounded,
                                        color: AppTheme.workOrderColor,
                                        size: 22,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            w.woNo,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 14,
                                              color: AppTheme.textPrimary,
                                            ),
                                          ),
                                          Text(
                                            w.title,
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
                                      '₹${w.value.toStringAsFixed(0)}',
                                      style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w800,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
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
                                    w.status,
                                    style: TextStyle(
                                      color: statusColor,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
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
      case 'completed':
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
