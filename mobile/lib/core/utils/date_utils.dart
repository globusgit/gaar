library mobile.core.utils.date_utils;

import 'package:intl/intl.dart';

class DateFormatUtils {
  DateFormatUtils._();

  static String formatDate(dynamic date, {String pattern = 'MMM dd, yyyy'}) {
    if (date == null) return '-';
    final dt = _parse(date);
    return DateFormat(pattern).format(dt);
  }

  static String formatDateTime(dynamic date) =>
      formatDate(date, pattern: 'MMM dd, yyyy hh:mm a');

  static DateTime _parse(dynamic date) {
    if (date is DateTime) return date;
    if (date is String) {
      try {
        return DateTime.parse(date);
      } catch (_) {
        return DateTime.now();
      }
    }
    return DateTime.now();
  }
}
