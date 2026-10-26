library mobile.features.fund_requests.models.fund_request_model;

class FundRequest {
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
    return FundRequest(
      id: json['_id'] ?? json['id'] ?? '',
      frNo: json['frNo'] ?? '',
      description: json['description'] ?? '',
      amount: (json['amount'] ?? 0).toDouble(),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      requestedBy: json['requestedBy'],
      requestedDate: json['requestedDate'],
      isApproved: json['isApproved'] ?? false,
      isAuthorized: json['isAuthorized'] ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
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
