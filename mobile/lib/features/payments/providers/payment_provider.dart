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
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;
  int _total = 0;

  String _search = '';
  String _status = '';
  String _sortField = 'createdAt';
  String _sortOrder = 'desc';

  List<Payment> get payments => _payments;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;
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
      _page = page;
      _hasMore = true;
      _payments = [];
      _search = search;
      _status = status;
      _sortField = sortField;
      _sortOrder = sortOrder;
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _payments;
    }
    if (_page == 1 && _payments.isEmpty) {
      _setLoading(true);
    } else {
      _loadingMore = true;
      notifyListeners();
    }
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.payments,
        query: {
          'orgId': orgId ?? '',
          'search': _search,
          'status': _status,
          'page': '$_page',
          'limit': '$limit',
          'sortField': _sortField,
          'sortOrder': _sortOrder,
        },
      );
      final decoded = ApiResponse.decodeMap(response.body);
      final list = decoded['data'] is List
          ? decoded['data'] as List
          : <dynamic>[];
      _total = (decoded['total'] as num?)?.toInt() ?? list.length;
      final items = list
          .map((e) => Payment.fromJson(e as Map<String, dynamic>))
          .toList();
      if (refresh || _page == 1) {
        _payments = items;
      } else {
        _payments.addAll(items);
      }
      _hasMore = _payments.length < _total || items.length >= limit;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _payments;
    } on ApiException catch (e) {
      _error = e.message;
      if (refresh || _page == 1) _payments = [];
      return _payments;
    } catch (e) {
      _error = e.toString();
      if (refresh || _page == 1) _payments = [];
      return _payments;
    } finally {
      if (_page == 1 && _payments.isEmpty && _loading) {
        _setLoading(false);
      } else {
        _loadingMore = false;
        _loading = false;
        notifyListeners();
      }
    }
  }

  Future<void> loadMore() async {
    if (_loadingMore || _loading || !_hasMore) return;
    await loadPayments(refresh: false);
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
