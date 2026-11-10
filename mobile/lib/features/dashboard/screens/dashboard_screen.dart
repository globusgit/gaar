library mobile.features.dashboard.screens.dashboard_screen;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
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
import 'package:mobile/features/admin/screens/admin_data_screen.dart';
import 'package:mobile/features/admin/screens/director_dashboard_screen.dart';
import 'package:mobile/features/admin/screens/ai_assistant_screen.dart';
import 'package:mobile/features/admin/screens/management_screens.dart';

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

  void _handleBack() {
    if (_selectedIndex != 0 || _modulePage != null) {
      setState(() {
        _selectedIndex = 0;
        _modulePage = null;
      });
      return;
    }
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Exit GAAR?'),
        content: const Text('Would you like to close the app?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Stay'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              SystemNavigator.pop();
            },
            child: const Text('Exit'),
          ),
        ],
      ),
    );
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
    final auth = context.watch<AuthProvider>();
    final granted =
        auth.user?.modules
            .map((module) => module.toLowerCase().replaceAll('_', '-'))
            .toSet() ??
        <String>{};
    final privileged = auth.user?.role == 'SYS_ADMIN';
    final navigation = <_BottomNavEntry>[
      const _BottomNavEntry(0, Icons.grid_view_rounded, 'Overview'),
      if (privileged || granted.contains('tenders'))
        const _BottomNavEntry(1, Icons.description_outlined, 'Tenders'),
      if (privileged || granted.contains('payments'))
        const _BottomNavEntry(2, Icons.payments_outlined, 'Payments'),
      if (privileged || granted.contains('employees'))
        const _BottomNavEntry(3, Icons.people_outline_rounded, 'Employees'),
      const _BottomNavEntry(4, Icons.settings_outlined, 'Settings'),
    ];
    return DashboardNavigationScope(
      onBack: _handleBack,
      child: PopScope<Object?>(
        canPop: false,
        onPopInvokedWithResult: (didPop, result) {
          if (!didPop) _handleBack();
        },
        child: Scaffold(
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
              border: Border(
                top: BorderSide(color: AppTheme.divider, width: 1),
              ),
            ),
            child: BottomNavigationBar(
              currentIndex: navigation
                  .indexWhere((entry) => entry.key == _selectedIndex)
                  .clamp(0, navigation.length - 1),
              onTap: (i) => setState(() {
                _selectedIndex = navigation[i].key;
                _visitedTabs.add(navigation[i].key);
                _modulePage = null;
              }),
              backgroundColor: Colors.transparent,
              elevation: 0,
              items: navigation
                  .map(
                    (entry) => BottomNavigationBarItem(
                      icon: Icon(entry.icon),
                      label: entry.label,
                    ),
                  )
                  .toList(),
            ),
          ),
        ),
      ),
    );
  }
}

class _BottomNavEntry {
  final int key;
  final IconData icon;
  final String label;
  const _BottomNavEntry(this.key, this.icon, this.label);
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
          final moduleNames =
              auth.user?.modules
                  .map((m) => m.toLowerCase().replaceAll('_', '-'))
                  .toSet() ??
              <String>{};
          final isSystemAdmin = auth.user?.role == 'SYS_ADMIN';
          final canTasks =
              isSystemAdmin ||
              moduleNames.contains('tasks') ||
              moduleNames.contains('task');
          final canTaskDashboard =
              auth.user?.role == 'DIRECTOR' ||
              auth.user?.role == 'SYS_ADMIN' ||
              moduleNames.contains('task-dashboard');
          final canReports = isSystemAdmin || moduleNames.contains('reports');
          final allowed = <String>{
            if (isSystemAdmin) ...[
              'tenders',
              'work-orders',
              'payments',
              'receivables',
              'fund-request',
              'employees',
              'clients',
              'users',
              'organizations',
              'audit-logs',
              'system-settings',
              'master-lists',
              'ai',
              'director-dashboard',
              'organization-settings',
              'director-dashboard',
              'tasks',
              'task-dashboard',
              'reports',
            ] else
              ...moduleNames,
          };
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
                        _SectionLabel(label: 'Statistics', action: null),
                        const SizedBox(height: 8),
                        _StatsGrid(
                          stats: dashboard.stats,
                          allowedModules: allowed,
                        ),
                        const SizedBox(height: 24),
                        _SectionLabel(label: 'Workspace', action: null),
                        const SizedBox(height: 8),
                        _ModuleGrid(
                          canTasks: canTasks,
                          canTaskDashboard: canTaskDashboard,
                          canReports: canReports,
                          allowedModules: allowed,
                        ),
                        const SizedBox(height: 24),
                        _SectionLabel(label: 'Recent Activity', action: null),
                        const SizedBox(height: 8),
                        _ActivityList(activities: dashboard.activities),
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
    final displayName =
        (auth.user?.employeeName != null && auth.user!.employeeName!.isNotEmpty)
        ? auth.user!.employeeName!
        : (auth.user?.username ?? 'User');
    final companyName = auth.user?.orgName;
    final greeting = _greeting();
    return SliverAppBar(
      expandedHeight: companyName != null && companyName.isNotEmpty ? 150 : 140,
      floating: false,
      pinned: true,
      backgroundColor: AppTheme.primary,
      elevation: 0,
      flexibleSpace: FlexibleSpaceBar(
        background: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xFF083344), Color(0xFF164E63), Color(0xFF134E4A)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.end,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                greeting,
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.72),
                  fontSize: 13,
                ),
              ),
              const SizedBox(height: 2),
              Row(
                children: [
                  EmployeeAvatar(
                    name: displayName,
                    photo: auth.user?.photo,
                    radius: 17,
                  ),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      displayName,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              if (companyName != null && companyName.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  companyName,
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.85),
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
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
  final Set<String> allowedModules;
  const _StatsGrid({required this.stats, required this.allowedModules});

  @override
  Widget build(BuildContext context) {
    final allItems = [
      _StatItem(
        'Tenders',
        stats?.totalTenders.toString() ?? '0',
        Icons.description_rounded,
        AppTheme.tenderColor,
        const TenderListScreen(),
        'tenders',
      ),
      _StatItem(
        'Work Orders',
        stats?.totalWorkOrders.toString() ?? '0',
        Icons.work_outline_rounded,
        AppTheme.workOrderColor,
        const WorkOrderListScreen(),
        'work-orders',
      ),
      _StatItem(
        'Payments',
        stats?.totalPayments.toString() ?? '0',
        Icons.payments_rounded,
        AppTheme.paymentColor,
        const PaymentListScreen(),
        'payments',
      ),
      _StatItem(
        'Receivables',
        stats?.totalReceivables.toString() ?? '0',
        Icons.account_balance_wallet_rounded,
        AppTheme.receivableColor,
        const ReceivableListScreen(),
        'receivables',
      ),
      _StatItem(
        'Fund Requests',
        stats?.totalFundRequests.toString() ?? '0',
        Icons.request_quote_rounded,
        AppTheme.fundReqColor,
        const FundRequestListScreen(),
        'fund-request',
      ),
      _StatItem(
        'Employees',
        stats?.totalEmployees.toString() ?? '0',
        Icons.people_rounded,
        AppTheme.employeeColor,
        const EmployeeListScreen(),
        'employees',
      ),
      _StatItem(
        'Clients',
        stats?.totalClients.toString() ?? '0',
        Icons.business_center_rounded,
        AppTheme.clientColor,
        const ClientListScreen(),
        'clients',
      ),
    ];
    final items = allItems
        .where((item) => allowedModules.contains(item.permission))
        .toList();

    final values = items.map((item) => int.tryParse(item.value) ?? 0).toList();
    final maxValue = values.fold<int>(
      0,
      (max, value) => value > max ? value : max,
    );
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppTheme.divider),
      ),
      child: Column(
        children: [
          SizedBox(
            height: 230,
            child: Row(
              children: [
                Expanded(
                  child: CustomPaint(
                    painter: _StatsDonutPainter(
                      values,
                      items.map((e) => e.color).toList(),
                    ),
                    child: Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${values.fold<int>(0, (a, b) => a + b)}',
                            style: const TextStyle(
                              fontSize: 26,
                              fontWeight: FontWeight.w800,
                              color: AppTheme.textPrimary,
                            ),
                          ),
                          const Text(
                            'Records',
                            style: TextStyle(color: AppTheme.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ListView(
                    shrinkWrap: true,
                    physics: const ClampingScrollPhysics(),
                    children: [
                      for (var i = 0; i < items.length; i++)
                        InkWell(
                          onTap: () => context
                              .findAncestorStateOfType<_DashboardScreenState>()
                              ?._openModule(items[i].page),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 5),
                            child: Row(
                              children: [
                                Container(
                                  width: 10,
                                  height: 10,
                                  decoration: BoxDecoration(
                                    color: items[i].color,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                                const SizedBox(width: 7),
                                Expanded(
                                  child: Text(
                                    items[i].title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppTheme.textPrimary,
                                    ),
                                  ),
                                ),
                                Text(
                                  items[i].value,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatsDonutPainter extends CustomPainter {
  _StatsDonutPainter(this.values, this.colors);
  final List<int> values;
  final List<Color> colors;
  @override
  void paint(Canvas canvas, Size size) {
    final total = values.fold<int>(0, (a, b) => a + b);
    final rect = Rect.fromCircle(
      center: size.center(Offset.zero),
      radius: size.shortestSide * .38,
    );
    if (total == 0) {
      canvas.drawArc(
        rect,
        0,
        6.2832,
        false,
        Paint()
          ..color = AppTheme.divider
          ..style = PaintingStyle.stroke
          ..strokeWidth = 18,
      );
      return;
    }
    var start = -1.5708;
    for (var i = 0; i < values.length; i++) {
      if (values[i] == 0) continue;
      final sweep = 6.2832 * values[i] / total;
      canvas.drawArc(
        rect,
        start,
        sweep,
        false,
        Paint()
          ..color = colors[i]
          ..style = PaintingStyle.stroke
          ..strokeWidth = 18
          ..strokeCap = StrokeCap.butt,
      );
      start += sweep;
    }
  }

  @override
  bool shouldRepaint(_StatsDonutPainter old) =>
      old.values != values || old.colors != colors;
}

class _StatItem {
  final String title, value;
  final IconData icon;
  final Color color;
  final Widget page;
  final String permission;
  const _StatItem(
    this.title,
    this.value,
    this.icon,
    this.color,
    this.page,
    this.permission,
  );
}

// ── Module Grid ─────────────────────────────────────────────────────────────
class _ModuleGrid extends StatelessWidget {
  final bool canTasks;
  final bool canTaskDashboard;
  final bool canReports;
  final Set<String> allowedModules;
  const _ModuleGrid({
    required this.canTasks,
    required this.canTaskDashboard,
    required this.canReports,
    required this.allowedModules,
  });

  @override
  Widget build(BuildContext context) {
    final allModules = [
      _ModuleItem(
        'Tenders',
        Icons.description_rounded,
        AppTheme.tenderColor,
        const TenderListScreen(),
        'tenders',
      ),
      _ModuleItem(
        'Work Orders',
        Icons.work_outline_rounded,
        AppTheme.workOrderColor,
        const WorkOrderListScreen(),
        'work-orders',
      ),
      _ModuleItem(
        'Payments',
        Icons.payments_rounded,
        AppTheme.paymentColor,
        const PaymentListScreen(),
        'payments',
      ),
      _ModuleItem(
        'Receivables',
        Icons.account_balance_wallet_rounded,
        AppTheme.receivableColor,
        const ReceivableListScreen(),
        'receivables',
      ),
      _ModuleItem(
        'Fund Requests',
        Icons.request_quote_rounded,
        AppTheme.fundReqColor,
        const FundRequestListScreen(),
        'fund-request',
      ),
      _ModuleItem(
        'Employees',
        Icons.people_rounded,
        AppTheme.employeeColor,
        const EmployeeListScreen(),
        'employees',
      ),
      _ModuleItem(
        'Clients',
        Icons.business_center_rounded,
        AppTheme.clientColor,
        const ClientListScreen(),
        'clients',
      ),
      if (canTasks)
        _ModuleItem(
          'Tasks',
          Icons.task_alt_rounded,
          AppTheme.primary,
          const TaskListScreen(),
        ),
      if (canTaskDashboard)
        _ModuleItem(
          'Task Dashboard',
          Icons.assignment_ind_rounded,
          AppTheme.info,
          const TaskDashboardScreen(),
        ),
      if (canReports)
        _ModuleItem(
          'Reports',
          Icons.bar_chart_rounded,
          AppTheme.secondary,
          const ReportsScreen(),
        ),
      if (allowedModules.contains('users'))
        _ModuleItem(
          'Users',
          Icons.manage_accounts_rounded,
          AppTheme.primary,
          const AdminDataScreen(title: 'Users', endpoint: '/api/user'),
          'users',
        ),
      if (allowedModules.contains('organizations'))
        _ModuleItem(
          'Organizations',
          Icons.apartment_rounded,
          AppTheme.teal,
          const AdminDataScreen(
            title: 'Organizations',
            endpoint: '/api/organization',
          ),
          'organizations',
        ),
      if (allowedModules.contains('audit-logs'))
        _ModuleItem(
          'Audit Logs',
          Icons.history_rounded,
          AppTheme.info,
          const AdminDataScreen(
            title: 'Audit Logs',
            endpoint: '/api/activity-log',
          ),
          'audit-logs',
        ),
      if (allowedModules.contains('system-settings'))
        _ModuleItem(
          'System Settings',
          Icons.tune_rounded,
          AppTheme.secondary,
          const SystemSettingsScreen(),
          'system-settings',
        ),
      if (allowedModules.contains('master-lists'))
        _ModuleItem(
          'Master Lists',
          Icons.list_alt_rounded,
          AppTheme.info,
          const MasterListsScreen(),
          'master-lists',
        ),
      if (allowedModules.contains('organization-settings'))
        _ModuleItem(
          'Organization Settings',
          Icons.apartment_rounded,
          AppTheme.teal,
          const OrganizationSettingsScreen(),
          'organization-settings',
        ),
      if (allowedModules.contains('director-dashboard'))
        _ModuleItem(
          'Director Dashboard',
          Icons.insights_rounded,
          AppTheme.primary,
          const DirectorDashboardScreen(),
          'director-dashboard',
        ),
      if (allowedModules.contains('ai'))
        _ModuleItem(
          'AI Assistant',
          Icons.auto_awesome_rounded,
          AppTheme.secondary,
          const AiAssistantScreen(),
          'ai',
        ),
    ];
    final modules = allModules
        .where(
          (item) =>
              item.permission == null ||
              allowedModules.contains(item.permission),
        )
        .toList();

    final columns = MediaQuery.sizeOf(context).width >= 600 ? 3 : 2;
    return GridView.count(
      crossAxisCount: columns,
      childAspectRatio: 1.15,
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
  final String? permission;
  const _ModuleItem(
    this.label,
    this.icon,
    this.color,
    this.page, [
    this.permission,
  ]);
}

class _ModuleCard extends StatelessWidget {
  final _ModuleItem item;
  const _ModuleCard({required this.item});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () {
          final dashboardState = context
              .findAncestorStateOfType<_DashboardScreenState>();
          if (dashboardState != null) {
            dashboardState._openModule(item.page);
          } else {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => item.page),
            );
          }
        },
        child: Container(
          margin: const EdgeInsets.all(5),
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
          decoration: BoxDecoration(
            color: AppTheme.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppTheme.divider, width: 1),
            boxShadow: const [
              BoxShadow(
                color: Color(0x080F172A),
                blurRadius: 10,
                offset: Offset(0, 3),
              ),
            ],
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: item.color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(item.icon, color: item.color, size: 26),
              ),
              const SizedBox(height: 10),
              Text(
                item.label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.textPrimary,
                  letterSpacing: -0.2,
                  height: 1.2,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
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
                child: const Icon(
                  Icons.history_rounded,
                  color: AppTheme.primary,
                  size: 20,
                ),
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
