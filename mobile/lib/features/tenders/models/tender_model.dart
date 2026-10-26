library mobile.features.tenders.models.tender_model;

class Tender {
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
    return Tender(
      id: json['_id'] ?? json['id'] ?? '',
      tenderNo: json['tenderNo'] ?? '',
      description: json['description'] ?? '',
      status: json['status'] ?? 'Draft',
      orgId: json['orgId'] ?? '',
      tenderDate: json['tenderDate'],
      closingDate: json['closingDate'],
      emd: (json['emd'] ?? 0).toDouble(),
      bg: (json['bg'] ?? 0).toDouble(),
      documentFee: (json['documentFee'] ?? 0).toDouble(),
      corpusFund: (json['corpusFund'] ?? 0).toDouble(),
      transactionFee: (json['transactionFee'] ?? 0).toDouble(),
      createdBy: json['createdBy'],
      createdAt: json['createdAt'],
      updatedAt: json['updatedAt'],
    );
  }

  Map<String, dynamic> toJson() => {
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
      data: (json['data'] as List?)
              ?.map((e) => fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      page: json['page'] ?? 1,
      limit: json['limit'] ?? 20,
      total: json['total'] ?? 0,
      totalPages: json['totalPages'] ?? 0,
    );
  }
}
