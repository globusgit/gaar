library mobile.features.tenders.models.tender_model;

class Tender {
  final Map<String, dynamic> raw;
  final String id;
  final String tenderNo;
  final String description;
  final String status;
  final String orgId;
  final String? tenderDate;
  final String? closingDate;
  final double emd;
  final double bg;
  final double documentFee;
  final double corpusFund;
  final double transactionFee;
  final String? createdBy;
  final String? createdAt;
  final String? updatedAt;

  Tender({
    this.raw = const {},
    required this.id,
    required this.tenderNo,
    required this.description,
    required this.status,
    required this.orgId,
    this.tenderDate,
    this.closingDate,
    this.emd = 0,
    this.bg = 0,
    this.documentFee = 0,
    this.corpusFund = 0,
    this.transactionFee = 0,
    this.createdBy,
    this.createdAt,
    this.updatedAt,
  });

  factory Tender.fromJson(Map<String, dynamic> json) {
    return Tender(raw: Map<String, dynamic>.from(json),
      id: json['_id'] ?? json['id'] ?? '',
      tenderNo: json['tenderNo'] ?? '',
      description: json['description'] ?? '',
      status: json['status'] ?? 'Draft',
      orgId: json['orgId'] ?? '',
      tenderDate: json['tenderDate']?.toString(),
      closingDate: json['tenderSubmissionLastDate']?.toString() ?? json['closingDate']?.toString(),
      emd: _toDouble(json['emdAmount'] ?? json['emd']),
      bg: _toDouble(json['bgAmount'] ?? json['bg']),
      documentFee: _toDouble(json['documentFee']),
      corpusFund: _toDouble(json['corpusFund']),
      transactionFee: _toDouble(json['transactionFee']),
      createdBy: json['createdBy']?.toString(),
      createdAt: json['createdAt']?.toString(),
      updatedAt: json['updatedAt']?.toString(),
    );
  }

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? 0;
  }

  Map<String, dynamic> toJson() => {...raw,
        'tenderNo': tenderNo,
        'description': description,
        'status': status,
        'orgId': orgId,
        'tenderDate': tenderDate,
        'closingDate': closingDate,
        'emd': emd,
        'bg': bg,
        'documentFee': documentFee,
        'corpusFund': corpusFund,
        'transactionFee': transactionFee,
      };
}

class PaginatedResponse<T> {
  final List<T> data;
  final int page;
  final int limit;
  final int total;
  final int totalPages;

  PaginatedResponse({
    required this.data,
    required this.page,
    required this.limit,
    required this.total,
    required this.totalPages,
  });

  factory PaginatedResponse.fromJson(
    Map<String, dynamic> json,
    T Function(Map<String, dynamic>) fromJson,
  ) {
    return PaginatedResponse(
      data: (json['data'] is List ? json['data'] as List : const [])
          .whereType<Map>()
          .map((e) => fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      page: json['page'] ?? 1,
      limit: json['limit'] ?? 20,
      total: json['total'] ?? 0,
      totalPages: json['totalPages'] ?? 0,
    );
  }
}
