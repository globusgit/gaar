library mobile.features.work_orders.models.work_order_model;

class WorkOrder {
  final Map<String, dynamic> raw;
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
    this.raw = const {},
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
    return WorkOrder(raw: Map<String, dynamic>.from(json),
      id: json['_id'] ?? json['id'] ?? '',
      woNo: json['woNo'] ?? '',
      title: json['woTitle'] ?? json['title'] ?? '',
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      tenderNo: json['tenderNo'],
      value: _toDouble(json['woValue'] ?? json['value']),
      startDate: json['actualStartDate']?.toString() ?? json['startDate']?.toString(),
      endDate: json['actualEndDate']?.toString() ?? json['projectCompletionDate']?.toString() ?? json['endDate']?.toString(),
      createdAt: json['createdAt']?.toString(),
    );
  }

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? 0;
  }

  Map<String, dynamic> toJson() => {...raw,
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
