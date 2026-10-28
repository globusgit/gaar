import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/payments/models/payment_model.dart';

class PaymentProvider extends ChangeNotifier {
  PaymentProvider({ApiClient? client, TokenStorage? storage})
    : _client = client ?? ApiClient(),
      _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<Payment> _payments = [];
  String? _error;
  bool _loading = false;
  int _total = 0;

  List<Payment> get payments => _payments;
  String? get error => _error;
  bool get loading => _loading;
  int get total => _total;

  Future<List<Payment>> loadPayments({
    bool refresh = false,
    String search = '',
    String status = '',
    int page = 1,
    int limit = 10,
    String sortField = 'createdAt',
    String sortOrder = 'desc',
  }) async {
    if (refresh) {
      _payments = [];
      _total = 0;
    }
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.payments,
        query: {
          'orgId': orgId ?? '',
          'search': search,
          'status': status,
          'page': '$page',
          'limit': '$limit',
          'sortField': sortField,
          'sortOrder': sortOrder,
        },
      );
      final decoded = ApiResponse.decodeMap(response.body);
      final list = decoded['data'] is List
          ? decoded['data'] as List
          : <dynamic>[];
      _total = (decoded['total'] as num?)?.toInt() ?? list.length;
      _payments = list
          .map((e) => Payment.fromJson(e as Map<String, dynamic>))
          .toList();
      return _payments;
    } on ApiException catch (e) {
      _error = e.message;
      _payments = [];
      return _payments;
    } catch (e) {
      _error = e.toString();
      _payments = [];
      return _payments;
    } finally {
      _setLoading(false);
    }
  }

  void clearError() {
    _clearError();
    notifyListeners();
  }

  void _setLoading(bool value) {
    _loading = value;
    notifyListeners();
  }

  void _clearError() {
    _error = null;
  }
}
