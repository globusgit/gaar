library mobile.features.payments.models.payment_model;

class Payment {
  final String id;
  final String type;
  final double amount;
  final String status;
  final String orgId;
  final String? paidTo;
  final String? date;
  final String? reference;
  final String? createdAt;

  Payment({
    required this.id,
    required this.type,
    required this.amount,
    required this.status,
    required this.orgId,
    this.paidTo,
    this.date,
    this.reference,
    this.createdAt,
  });

  factory Payment.fromJson(Map<String, dynamic> json) {
    return Payment(
      id: json['_id'] ?? json['id'] ?? '',
      type: json['type'] ?? '',
      amount: (json['amount'] ?? 0).toDouble(),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      paidTo: json['paidTo'],
      date: json['date'],
      reference: json['reference'],
      createdAt: json['createdAt'],
    );
  }

  Map<String, dynamic> toJson() => {
        'type': type,
        'amount': amount,
        'status': status,
        'orgId': orgId,
        'paidTo': paidTo,
        'date': date,
        'reference': reference,
      };
}
