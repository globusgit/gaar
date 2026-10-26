library mobile.features.receivables.models.receivable_model;

/// Maps to the ReceivableInfo document returned by /api/receivable.
class Receivable {
  final String id;
  final String paymentFrom;
  final double amount;          // receivableAmount
  final double receivedAmount;
  final double balanceAmount;
  final String status;
  final String orgId;
  final String? description;
  final String? dueDate;
  final String? createdAt;

  Receivable({
    required this.id,
    required this.paymentFrom,
    required this.amount,
    required this.receivedAmount,
    required this.balanceAmount,
    required this.status,
    required this.orgId,
    this.description,
    this.dueDate,
    this.createdAt,
  });

  factory Receivable.fromJson(Map<String, dynamic> json) {
    return Receivable(
      id: json['_id'] ?? json['id'] ?? '',
      paymentFrom: json['paymentFrom']?.toString() ?? '',
      amount: _toDouble(json['receivableAmount'] ?? json['amount']),
      receivedAmount: _toDouble(json['receivedAmount']),
      balanceAmount: _toDouble(json['balanceReceivableAmount'] ?? json['balanceAmount']),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      description: json['description'],
      dueDate: json['dueDate']?.toString(),
      createdAt: json['createdAt']?.toString(),
    );
  }

  static double _toDouble(dynamic v) {
    if (v == null) return 0.0;
    if (v is double) return v;
    if (v is int) return v.toDouble();
    return double.tryParse(v.toString()) ?? 0.0;
  }

  Map<String, dynamic> toJson() => {
        'paymentFrom': paymentFrom,
        'receivableAmount': amount,
        'status': status,
        'orgId': orgId,
        'dueDate': dueDate,
      };
}
