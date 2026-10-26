library mobile.features.receivables.models.receivable_model;

class Receivable {
  final String id;
  final String paymentFrom;
  final double amount;
  final String status;
  final String orgId;
  final String? dueDate;
  final String? createdAt;

  Receivable({
    required this.id,
    required this.paymentFrom,
    required this.amount,
    required this.status,
    required this.orgId,
    this.dueDate,
    this.createdAt,
  });

  factory Receivable.fromJson(Map<String, dynamic> json) {
    return Receivable(
      id: json['_id'] ?? json['id'] ?? '',
      paymentFrom: json['paymentFrom'] ?? '',
      amount: (json['amount'] ?? 0).toDouble(),
      status: json['status'] ?? 'Pending',
      orgId: json['orgId'] ?? '',
      dueDate: json['dueDate'],
      createdAt: json['createdAt'],
    );
  }

  Map<String, dynamic> toJson() => {
        'paymentFrom': paymentFrom,
        'amount': amount,
        'status': status,
        'orgId': orgId,
        'dueDate': dueDate,
      };
}
