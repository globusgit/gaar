import 'package:flutter/material.dart';

enum PickerFieldType { date, time }

class DateTimePickerTextFormField extends StatelessWidget {
  const DateTimePickerTextFormField({
    super.key,
    required this.controller,
    required this.labelText,
    required this.type,
    required this.decoration,
    this.validator,
    this.style,
    this.cursorColor,
  });

  final TextEditingController controller;
  final String labelText;
  final PickerFieldType type;
  final InputDecoration decoration;
  final FormFieldValidator<String>? validator;
  final TextStyle? style;
  final Color? cursorColor;

  Future<void> _pick(BuildContext context) async {
    if (type == PickerFieldType.date) {
      final firstDate = DateTime(1900);
      final lastDate = DateTime(2100);
      var initialDate =
          DateTime.tryParse(controller.text.trim()) ?? DateTime.now();
      if (initialDate.isBefore(firstDate)) initialDate = firstDate;
      if (initialDate.isAfter(lastDate)) initialDate = lastDate;

      final selectedDate = await showDatePicker(
        context: context,
        initialDate: initialDate,
        firstDate: firstDate,
        lastDate: lastDate,
      );
      if (selectedDate != null) {
        controller.text =
            '${selectedDate.year.toString().padLeft(4, '0')}-'
            '${selectedDate.month.toString().padLeft(2, '0')}-'
            '${selectedDate.day.toString().padLeft(2, '0')}';
      }
      return;
    }

    final timeParts = controller.text.trim().split(':');
    final hour = timeParts.isNotEmpty ? int.tryParse(timeParts.first) : null;
    final minute = timeParts.length > 1
        ? int.tryParse(timeParts[1].split(' ').first)
        : null;
    final initialTime =
        hour != null &&
            hour >= 0 &&
            hour < 24 &&
            minute != null &&
            minute >= 0 &&
            minute < 60
        ? TimeOfDay(hour: hour, minute: minute)
        : TimeOfDay.now();

    final selectedTime = await showTimePicker(
      context: context,
      initialTime: initialTime,
    );
    if (selectedTime != null) {
      controller.text =
          '${selectedTime.hour.toString().padLeft(2, '0')}:'
          '${selectedTime.minute.toString().padLeft(2, '0')}';
    }
  }

  @override
  Widget build(BuildContext context) => TextFormField(
    controller: controller,
    readOnly: true,
    style: style,
    cursorColor: cursorColor,
    decoration: decoration.copyWith(
      labelText: labelText,
      suffixIcon: IconButton(
        onPressed: () => _pick(context),
        icon: Icon(
          type == PickerFieldType.date
              ? Icons.calendar_today_outlined
              : Icons.access_time,
        ),
      ),
    ),
    onTap: () => _pick(context),
    validator: validator,
  );
}
