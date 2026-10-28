library mobile.features.payments.models.payment_model;

/// Maps to the PaymentInfo document returned by /api/payment.
/// Field names match the backend schema exactly.
class Payment {
  final Map<String, dynamic> raw;
  final String id;
  final String type;       // paymentType
  final double amount;     // requestAmount
  final double paidAmount;
  final String status;
  final String orgId;
  final String? paidTo;   // paymentTo
  final String? description;
  final String? woNo;
  final String? tenderNo;
  final String? requestedBy;
  final String? createdAt;

  Payment({
    this.raw = const {},
    required this.id,
    required this.type,
    required this.amount,
    required this.paidAmount,
    required this.status,
    required this.orgId,
    this.paidTo,
    this.description,
    this.woNo,
    this.tenderNo,
    this.requestedBy,
    this.createdAt,
  });

  factory Payment.fromJson(Map<String, dynamic> json) {
    return Payment(raw: Map<String, dynamic>.from(json),
      id: json['_id'] ?? json['id'] ?? '',
      // API uses paymentType, fall back to type for safety
      type: json['paymentType'] ?? json['type'] ?? 'Payment',
      // API uses requestAmount, fall back to amount
      amount: _toDouble(json['requestAmount'] ?? json['amount']),
      paidAmount: _toDouble(json['paidAmount']),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      // API uses paymentTo, fall back to paidTo
      paidTo: json['paymentTo'] ?? json['paidTo'],
      description: json['description'],
      woNo: json['woNo'],
      tenderNo: json['tenderNo'],
      requestedBy: json['requestedBy'],
      createdAt: json['createdAt']?.toString(),
    );
  }

  static double _toDouble(dynamic v) {
    if (v == null) return 0.0;
    if (v is double) return v;
    if (v is int) return v.toDouble();
    return double.tryParse(v.toString()) ?? 0.0;
  }

  Map<String, dynamic> toJson() => {...raw,
        'paymentType': type,
        'requestAmount': amount,
        'status': status,
        'orgId': orgId,
        'paymentTo': paidTo,
        'description': description,
      };
}
