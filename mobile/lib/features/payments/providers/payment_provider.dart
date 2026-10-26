library mobile.features.payments.providers.payment_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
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

  List<Payment> get payments => _payments;
  String? get error => _error;
  bool get loading => _loading;

  Future<List<Payment>> loadPayments({bool refresh = false}) async {
    if (refresh) _payments = [];
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.payments,
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '50',
        },
      );
      final data = _decodeMap(response.body);
      final list = (data['data'] ?? data) as List;
      _payments = list
          .map((e) => Payment.fromJson(e as Map<String, dynamic>))
          .toList();
      return _payments;
    } on ApiException catch (e) {
      _error = e.message;
      return _payments;
    } catch (e) {
      _error = e.toString();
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

  Map<String, dynamic> _decodeMap(String body) {
    try {
      return jsonDecode(body) as Map<String, dynamic>;
    } catch (_) {
      return <String, dynamic>{};
    }
  }
}
