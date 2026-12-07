library mobile.core.api.api_client;

import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart' show MediaType;
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/config/app_config.dart';
import 'package:mobile/core/storage/token_storage.dart';

class ApiClient {
  ApiClient({http.Client? client, TokenStorage? storage})
    : _client = client ?? http.Client(),
      _storage = storage ?? TokenStorage();

  final http.Client _client;
  final TokenStorage _storage;

  Future<Map<String, String>> _headers() async {
    final token = await _storage.getToken();
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  Future<http.Response> get(String path, {Map<String, String>? query}) async {
    final baseUri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final mergedQuery = <String, String>{
      ...baseUri.queryParameters,
      if (query != null) ...query,
    };
    final uri = baseUri.replace(
      queryParameters: mergedQuery.isEmpty ? null : mergedQuery,
    );
    final response = await _client
        .get(uri, headers: await _headers())
        .timeout(AppConfig.requestTimeout);
    return _handle(response);
  }

  Future<http.Response> post(
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
  }) async {
    final baseUri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final mergedQuery = <String, String>{
      ...baseUri.queryParameters,
      if (query != null) ...query,
    };
    final uri = baseUri.replace(
      queryParameters: mergedQuery.isEmpty ? null : mergedQuery,
    );
    final response = await _client
        .post(
          uri,
          headers: await _headers(),
          body: body != null ? jsonEncode(body) : null,
        )
        .timeout(AppConfig.requestTimeout);
    return _handle(response);
  }

  Future<http.Response> postMultipart(
    String path, {
    required Map<String, String> fields,
    Map<String, List<String>> repeatedFields = const {},
    Map<String, List<MultipartUploadFile>> files = const {},
  }) => _sendMultipart(
    'POST',
    path,
    fields: fields,
    repeatedFields: repeatedFields,
    files: files,
  );

  Future<http.Response> putMultipart(
    String path, {
    required Map<String, String> fields,
    Map<String, List<String>> repeatedFields = const {},
    Map<String, List<MultipartUploadFile>> files = const {},
  }) => _sendMultipart(
    'PUT',
    path,
    fields: fields,
    repeatedFields: repeatedFields,
    files: files,
  );

  Future<http.Response> _sendMultipart(
    String method,
    String path, {
    required Map<String, String> fields,
    Map<String, List<String>> repeatedFields = const {},
    Map<String, List<MultipartUploadFile>> files = const {},
  }) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final request = http.MultipartRequest(method, uri);
    request.headers.addAll(await _headers());
    request.headers.remove('Content-Type');
    request.fields.addAll(fields);
    for (final entry in repeatedFields.entries) {
      for (final value in entry.value) {
        request.files.add(http.MultipartFile.fromString(entry.key, value));
      }
    }
    for (final entry in files.entries) {
      for (final file in entry.value) {
        request.files.add(
          http.MultipartFile.fromBytes(
            entry.key,
            file.bytes,
            filename: file.fileName,
            contentType: file.contentType == null
                ? null
                : MediaType.parse(file.contentType!),
          ),
        );
      }
    }
    final streamed = await _client
        .send(request)
        .timeout(AppConfig.requestTimeout);
    final response = await http.Response.fromStream(streamed);
    return _handle(response);
  }

  Future<http.Response> put(
    String path, {
    required Map<String, dynamic> body,
    Map<String, String>? query,
  }) async {
    final baseUri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final mergedQuery = <String, String>{
      ...baseUri.queryParameters,
      if (query != null) ...query,
    };
    final uri = baseUri.replace(
      queryParameters: mergedQuery.isEmpty ? null : mergedQuery,
    );
    final response = await _client
        .put(uri, headers: await _headers(), body: jsonEncode(body))
        .timeout(AppConfig.requestTimeout);
    return _handle(response);
  }

  Future<http.Response> patch(
    String path, {
    required Map<String, dynamic> body,
    Map<String, String>? query,
  }) async {
    final baseUri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final mergedQuery = <String, String>{
      ...baseUri.queryParameters,
      if (query != null) ...query,
    };
    final uri = baseUri.replace(
      queryParameters: mergedQuery.isEmpty ? null : mergedQuery,
    );
    final response = await _client
        .patch(uri, headers: await _headers(), body: jsonEncode(body))
        .timeout(AppConfig.requestTimeout);
    return _handle(response);
  }

  Future<http.Response> delete(
    String path, {
    Map<String, String>? query,
  }) async {
    final baseUri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final mergedQuery = <String, String>{
      ...baseUri.queryParameters,
      if (query != null) ...query,
    };
    final uri = baseUri.replace(
      queryParameters: mergedQuery.isEmpty ? null : mergedQuery,
    );
    final response = await _client
        .delete(uri, headers: await _headers())
        .timeout(AppConfig.requestTimeout);
    return _handle(response);
  }

  http.Response _handle(http.Response response) {
    switch (response.statusCode) {
      case 200:
      case 201:
      case 204:
        return response;
      case 401:
        throw UnauthorizedException(_extractMessage(response));
      case 403:
        throw ApiException(_extractMessage(response), 403);
      case 404:
        throw NotFoundException(_extractMessage(response));
      case 422:
        throw ApiException(_extractMessage(response), 422);
      case 429:
        throw ApiException(_extractMessage(response), 429);
      case 500:
        throw ServerException(_extractMessage(response));
      default:
        throw ApiException(_extractMessage(response), response.statusCode);
    }
  }

  String _extractMessage(http.Response response) {
    try {
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      return body['message'] ?? body['error'] ?? response.body;
    } catch (_) {
      return response.body.isEmpty
          ? 'Request failed with status ${response.statusCode}'
          : response.body;
    }
  }

  void dispose() {
    _client.close();
  }
}

class MultipartUploadFile {
  const MultipartUploadFile({
    required this.fileName,
    required this.bytes,
    this.contentType,
  });

  final String fileName;
  final List<int> bytes;

  /// Optional MIME type (e.g. `image/jpeg`). When omitted the part is sent as
  /// `application/octet-stream`, exactly as before.
  final String? contentType;
}
