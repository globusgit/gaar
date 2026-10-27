library mobile.features.dashboard.screens.dashboard_screen;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/stat_card.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:mobile/features/dashboard/providers/dashboard_provider.dart';
import 'package:mobile/features/tenders/screens/tender_list_screen.dart';
import 'package:mobile/features/work_orders/screens/work_order_list_screen.dart';
import 'package:mobile/features/payments/screens/payment_list_screen.dart';
import 'package:mobile/features/receivables/screens/receivable_list_screen.dart';
import 'package:mobile/features/fund_requests/screens/fund_request_list_screen.dart';
import 'package:mobile/features/employees/screens/employee_list_screen.dart';
import 'package:mobile/features/clients/screens/client_list_screen.dart';
import 'package:mobile/features/settings/screens/settings_screen.dart';
import 'package:mobile/features/tasks/screens/task_list_screen.dart';
import 'package:mobile/features/tasks/screens/task_dashboard_screen.dart';
import 'package:mobile/features/reports/screens/reports_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _selectedIndex = 0;
  final Set<int> _visitedTabs = {0};
  Widget? _modulePage;

  void _openModule(Widget page) {
    setState(() {
      _modulePage = page;
      _selectedIndex = 5;
    });
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<DashboardProvider>().loadStats();
      context.read<DashboardProvider>().loadActivities();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      body: _selectedIndex == 0
          ? const _OverviewTab()
          : _selectedIndex == 1
              ? const TenderListScreen()
              : _selectedIndex == 2
                  ? const PaymentListScreen()
                  : _selectedIndex == 3
                      ? const EmployeeListScreen()
                      : _selectedIndex == 4
                          ? const SettingsScreen()
                          : _modulePage ?? const _OverviewTab(),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: AppTheme.surface,
          border: Border(top: BorderSide(color: AppTheme.divider, width: 1)),
        ),
        child: BottomNavigationBar(
          currentIndex: _selectedIndex > 4 ? 0 : _selectedIndex,
          onTap: (i) => setState(() {
            _selectedIndex = i;
            _visitedTabs.add(i);
            _modulePage = null;
          }),
          backgroundColor: Colors.transparent,
          elevation: 0,
          items: const [
            BottomNavigationBarItem(
              icon: Icon(Icons.grid_view_rounded),
              label: 'Overview',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.description_outlined),
              label: 'Tenders',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.payments_outlined),
              label: 'Payments',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.people_outline_rounded),
              label: 'Employees',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.settings_outlined),
              label: 'Settings',
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Overview Tab
// ─────────────────────────────────────────────────────────────────────────────
class _OverviewTab extends StatelessWidget {
  const _OverviewTab();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      body: Consumer2<DashboardProvider, AuthProvider>(
        builder: (_, dashboard, auth, __) {
          final moduleNames = auth.user?.modules.map((m) => m.toLowerCase().replaceAll('_', '-')).toSet() ?? <String>{};
          final isSystemAdmin = auth.user?.role == 'SYS_ADMIN';
          final canTasks = isSystemAdmin || moduleNames.contains('tasks') || moduleNames.contains('task');
          final canTaskDashboard = auth.user?.role == 'DIRECTOR' || auth.user?.role == 'SYS_ADMIN' || moduleNames.contains('task-dashboard');
          final canReports = isSystemAdmin || moduleNames.contains('reports');
          return NestedScrollView(
            headerSliverBuilder: (ctx, _) => [
              _buildAppBar(ctx, auth, dashboard),
            ],
            body: dashboard.loading && dashboard.stats == null
                ? const PageLoading()
                : dashboard.error != null && dashboard.stats == null
                    ? AppError(
                        message: dashboard.error!,
                        onRetry: () => dashboard.loadStats(),
                      )
                    : RefreshIndicator(
                        onRefresh: () async {
                          await dashboard.loadStats();
                          await dashboard.loadActivities();
                        },
                        child: ListView(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                          children: [
                            _SectionLabel(
                              label: 'Statistics',
                              action: null,
                            ),
                            const SizedBox(height: 8),
                            _StatsGrid(stats: dashboard.stats),
                            const SizedBox(height: 24),
                            _SectionLabel(
                              label: 'Modules',
                              action: null,
                            ),
                            const SizedBox(height: 8),
                            _ModuleGrid(canTasks: canTasks, canTaskDashboard: canTaskDashboard, canReports: canReports),
                            const SizedBox(height: 24),
                            _SectionLabel(label: 'Recent Activity', action: null),
                            const SizedBox(height: 8),
                            _ActivityList(
                                activities: dashboard.activities),
                          ],
                        ),
                      ),
          );
        },
      ),
    );
  }

  SliverAppBar _buildAppBar(
    BuildContext context,
    AuthProvider auth,
    DashboardProvider dashboard,
  ) {
    final username = auth.user?.username ?? 'User';
    final greeting = _greeting();
    return SliverAppBar(
      expandedHeight: 140,
      floating: false,
      pinned: true,
      backgroundColor: AppTheme.primary,
      elevation: 0,
      flexibleSpace: FlexibleSpaceBar(
        background: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [
                Color(0xFF1E1B4B),
                Color(0xFF3730A3),
                Color(0xFF4F46E5),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.end,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                greeting,
                style: TextStyle(
                  color: Colors.white.withOpacity(0.7),
                  fontSize: 13,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                username,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
        titlePadding: EdgeInsets.zero,
      ),
      title: const Text(
        'Dashboard',
        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
      ),
      actions: [
        IconButton(
          icon: const Icon(Icons.logout_rounded, color: Colors.white),
          onPressed: () async {
            await context.read<AuthProvider>().logout();
            if (context.mounted) {
              Navigator.of(context)
                  .pushNamedAndRemoveUntil('/login', (r) => false);
            }
          },
        ),
      ],
    );
  }

  String _greeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good morning,';
    if (h < 17) return 'Good afternoon,';
    return 'Good evening,';
  }
}

// ── Stats Grid ─────────────────────────────────────────────────────────────
class _StatsGrid extends StatelessWidget {
  final dynamic stats;
  const _StatsGrid({required this.stats});

  @override
  Widget build(BuildContext context) {
    final items = [
      _StatItem('Tenders', stats?.totalTenders.toString() ?? '0',
          Icons.description_rounded, AppTheme.tenderColor, const TenderListScreen()),
      _StatItem('Work Orders', stats?.totalWorkOrders.toString() ?? '0',
          Icons.work_outline_rounded, AppTheme.workOrderColor, const WorkOrderListScreen()),
      _StatItem('Payments', stats?.totalPayments.toString() ?? '0',
          Icons.payments_rounded, AppTheme.paymentColor, const PaymentListScreen()),
      _StatItem('Receivables', stats?.totalReceivables.toString() ?? '0',
          Icons.account_balance_wallet_rounded, AppTheme.receivableColor, const ReceivableListScreen()),
      _StatItem('Fund Requests', stats?.totalFundRequests.toString() ?? '0',
          Icons.request_quote_rounded, AppTheme.fundReqColor, const FundRequestListScreen()),
      _StatItem('Employees', stats?.totalEmployees.toString() ?? '0',
          Icons.people_rounded, AppTheme.employeeColor, const EmployeeListScreen()),
      _StatItem('Clients', stats?.totalClients.toString() ?? '0',
          Icons.business_center_rounded, AppTheme.clientColor, const ClientListScreen()),
    ];

    return GridView.count(
      crossAxisCount: 2,
      childAspectRatio: 1.55,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      children: items
          .map((item) => StatCard(
                title: item.title,
                value: item.value,
                icon: item.icon,
                color: item.color,
                onTap: () => context
                    .findAncestorStateOfType<_DashboardScreenState>()
                    ?._openModule(item.page),
              ))
          .toList(),
    );
  }
}

class _StatItem {
  final String title, value;
  final IconData icon;
  final Color color;
  final Widget page;
  const _StatItem(this.title, this.value, this.icon, this.color, this.page);
}

// ── Module Grid ─────────────────────────────────────────────────────────────
class _ModuleGrid extends StatelessWidget {
  final bool canTasks;
  final bool canTaskDashboard;
  final bool canReports;
  const _ModuleGrid({required this.canTasks, required this.canTaskDashboard, required this.canReports});

  @override
  Widget build(BuildContext context) {
    final modules = [
      _ModuleItem('Tenders', Icons.description_rounded,
          AppTheme.tenderColor, const TenderListScreen()),
      _ModuleItem('Work Orders', Icons.work_outline_rounded,
          AppTheme.workOrderColor, const WorkOrderListScreen()),
      _ModuleItem('Payments', Icons.payments_rounded,
          AppTheme.paymentColor, const PaymentListScreen()),
      _ModuleItem('Receivables', Icons.account_balance_wallet_rounded,
          AppTheme.receivableColor, const ReceivableListScreen()),
      _ModuleItem('Fund Requests', Icons.request_quote_rounded,
          AppTheme.fundReqColor, const FundRequestListScreen()),
      _ModuleItem('Employees', Icons.people_rounded,
          AppTheme.employeeColor, const EmployeeListScreen()),
      _ModuleItem('Clients', Icons.business_center_rounded,
          AppTheme.clientColor, const ClientListScreen()),
      if (canTasks) _ModuleItem('Tasks', Icons.task_alt_rounded,
          AppTheme.primary, const TaskListScreen()),
      if (canTaskDashboard) _ModuleItem('Task Dashboard', Icons.assignment_ind_rounded,
          AppTheme.info, const TaskDashboardScreen()),
      if (canReports) _ModuleItem('Reports', Icons.bar_chart_rounded,
          AppTheme.secondary, const ReportsScreen()),
    ];

    return GridView.count(
      crossAxisCount: 4,
      childAspectRatio: 0.82,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      children: modules.map((m) => _ModuleCard(item: m)).toList(),
    );
  }
}

class _ModuleItem {
  final String label;
  final IconData icon;
  final Color color;
  final Widget page;
  const _ModuleItem(this.label, this.icon, this.color, this.page);
}

class _ModuleCard extends StatelessWidget {
  final _ModuleItem item;
  const _ModuleCard({required this.item});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        final dashboardState = context.findAncestorStateOfType<_DashboardScreenState>();
        if (dashboardState != null) {
          dashboardState._openModule(item.page);
        } else {
          Navigator.push(context, MaterialPageRoute(builder: (_) => item.page));
        }
      },
      child: Container(
        margin: const EdgeInsets.all(4),
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
        decoration: BoxDecoration(
          color: AppTheme.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppTheme.divider, width: 1),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: item.color.withOpacity(0.12),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Icon(item.icon, color: item.color, size: 24),
            ),
            const SizedBox(height: 8),
            Text(
              item.label,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w600,
                color: AppTheme.textPrimary,
                height: 1.3,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}

// ── Activity List ────────────────────────────────────────────────────────────
class _ActivityList extends StatelessWidget {
  final List activities;
  const _ActivityList({required this.activities});

  @override
  Widget build(BuildContext context) {
    if (activities.isEmpty) {
      return const EmptyState(
        icon: Icons.access_time_rounded,
        title: 'No recent activity',
        subtitle: 'Activity will appear here once you get started.',
      );
    }
    return Column(
      children: activities.take(8).map<Widget>((a) {
        return Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppTheme.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppTheme.divider, width: 1),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppTheme.primary.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.history_rounded,
                    color: AppTheme.primary, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      a.entity ?? '',
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${a.action} — ${a.description}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.textSecondary,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                DateFormatUtils.formatDate(a.date),
                style: const TextStyle(
                  fontSize: 10,
                  color: AppTheme.textTertiary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }
}

// ── Section Label ───────────────────────────────────────────────────────────
class _SectionLabel extends StatelessWidget {
  final String label;
  final Widget? action;
  const _SectionLabel({required this.label, this.action});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: AppTheme.textPrimary,
            letterSpacing: -0.2,
          ),
        ),
        if (action != null) ...[const Spacer(), action!],
      ],
    );
  }
}
