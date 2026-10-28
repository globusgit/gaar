library mobile.features.fund_requests.models.fund_request_model;

class FundRequest {
  final Map<String, dynamic> raw;
  final String id;
  final String frNo;
  final String description;
  final double amount;
  final String status;
  final String orgId;
  final String? requestedBy;
  final String? requestedDate;
  final bool isApproved;
  final bool isAuthorized;

  FundRequest({
    this.raw = const {},
    required this.id,
    required this.frNo,
    required this.description,
    required this.amount,
    required this.status,
    required this.orgId,
    this.requestedBy,
    this.requestedDate,
    this.isApproved = false,
    this.isAuthorized = false,
  });

  factory FundRequest.fromJson(Map<String, dynamic> json) {
    return FundRequest(raw: Map<String, dynamic>.from(json),
      id: json['_id'] ?? json['id'] ?? '',
      frNo: json['frNo'] ?? '',
      description: json['description'] ?? '',
      amount: _toDouble(json['amount']),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      requestedBy: json['requestedBy']?.toString(),
      requestedDate: json['requestedDate']?.toString(),
      isApproved: json['isApproved'] ?? false,
      isAuthorized: json['isAuthorized'] ?? false,
    );
  }

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? 0;
  }

  Map<String, dynamic> toJson() => {...raw,
        'frNo': frNo,
        'description': description,
        'amount': amount,
        'status': status,
        'orgId': orgId,
        'requestedBy': requestedBy,
        'requestedDate': requestedDate,
        'isApproved': isApproved,
        'isAuthorized': isAuthorized,
      };
}
