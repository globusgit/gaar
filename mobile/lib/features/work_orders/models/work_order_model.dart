library mobile.features.work_orders.models.work_order_model;

class WorkOrder {
  final String id;
  final String woNo;
  final String title;
  final String status;
  final String orgId;
  final String? tenderNo;
  final double value;
  final String? startDate;
  final String? endDate;
  final String? createdAt;

  WorkOrder({
    required this.id,
    required this.woNo,
    required this.title,
    required this.status,
    required this.orgId,
    this.tenderNo,
    this.value = 0,
    this.startDate,
    this.endDate,
    this.createdAt,
  });

  factory WorkOrder.fromJson(Map<String, dynamic> json) {
    return WorkOrder(
      id: json['_id'] ?? json['id'] ?? '',
      woNo: json['woNo'] ?? '',
      title: json['title'] ?? '',
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      tenderNo: json['tenderNo'],
      value: (json['value'] ?? 0).toDouble(),
      startDate: json['startDate'],
      endDate: json['endDate'],
      createdAt: json['createdAt'],
    );
  }

  Map<String, dynamic> toJson() => {
        'woNo': woNo,
        'title': title,
        'status': status,
        'orgId': orgId,
        'tenderNo': tenderNo,
        'value': value,
        'startDate': startDate,
        'endDate': endDate,
      };
}
