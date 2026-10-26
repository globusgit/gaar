library mobile.features.dashboard.models.dashboard_models;

class DashboardStats {
  final int totalTenders;
  final int totalWorkOrders;
  final int totalPayments;
  final int totalReceivables;
  final int totalFundRequests;
  final int totalEmployees;
  final int totalClients;
  final double totalReceivableAmount;
  final double totalPaymentAmount;

  DashboardStats({
    required this.totalTenders,
    required this.totalWorkOrders,
    required this.totalPayments,
    required this.totalReceivables,
    required this.totalFundRequests,
    required this.totalEmployees,
    required this.totalClients,
    required this.totalReceivableAmount,
    required this.totalPaymentAmount,
  });

  factory DashboardStats.fromJson(Map<String, dynamic> json) {
    return DashboardStats(
      totalTenders: json['totalTenders'] ?? 0,
      totalWorkOrders: json['totalWorkOrders'] ?? 0,
      totalPayments: json['totalPayments'] ?? 0,
      totalReceivables: json['totalReceivables'] ?? 0,
      totalFundRequests: json['totalFundRequests'] ?? 0,
      totalEmployees: json['totalEmployees'] ?? 0,
      totalClients: json['totalClients'] ?? 0,
      totalReceivableAmount: (json['totalReceivableAmount'] ?? 0).toDouble(),
      totalPaymentAmount: (json['totalPaymentAmount'] ?? 0).toDouble(),
    );
  }
}

class RecentActivity {
  final String id;
  final String entity;
  final String action;       // mapped from 'activity' field in API
  final String description;
  final String date;

  RecentActivity({
    required this.id,
    required this.entity,
    required this.action,
    required this.description,
    required this.date,
  });

  factory RecentActivity.fromJson(Map<String, dynamic> json) {
    return RecentActivity(
      id: json['_id'] ?? json['id'] ?? '',
      entity: json['entity'] ?? '',
      // API stores the action string as 'activity', not 'action'
      action: json['activity'] ?? json['action'] ?? '',
      description: json['description'] ?? '',
      date: json['date']?.toString() ?? json['createdAt']?.toString() ?? '',
    );
  }
}
