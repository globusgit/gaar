library mobile.core.api.api_response;

import 'dart:convert';

/// Reads the list payloads used by the API's paginated collection endpoints.
class ApiResponse {
  ApiResponse._();

  static Map<String, dynamic> decodeMap(String body) {
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) return decoded;
    throw const FormatException('Expected an object response from the server.');
  }

  static List<Map<String, dynamic>> decodeList(String body) {
    final decoded = jsonDecode(body);
    dynamic value = decoded;

    // API collections are normally { data: [...], ... }. Accept a direct
    // list and common nested envelopes for compatibility with older routes.
    for (var depth = 0; depth < 3; depth++) {
      if (value is List) {
        return value.whereType<Map>().map((item) =>
            Map<String, dynamic>.from(item)).toList();
      }
      if (value is! Map) break;
      final map = Map<String, dynamic>.from(value);
      value = map['data'] ?? map['results'] ?? map['items'];
    }

    if (value == null) return const [];
    throw const FormatException('The server returned an unexpected list response.');
  }
}

