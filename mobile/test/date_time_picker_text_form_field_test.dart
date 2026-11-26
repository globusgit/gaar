import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/widgets/date_time_picker_text_form_field.dart';

void main() {
  testWidgets('date field opens a date picker and stores an ISO date', (
    tester,
  ) async {
    final controller = TextEditingController();

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DateTimePickerTextFormField(
            controller: controller,
            labelText: 'Due date',
            type: PickerFieldType.date,
            decoration: const InputDecoration(),
          ),
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.calendar_today_outlined));
    await tester.pumpAndSettle();
    expect(find.byType(DatePickerDialog), findsOneWidget);

    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();

    expect(controller.text, matches(RegExp(r'^\d{4}-\d{2}-\d{2}$')));
    controller.dispose();
  });

  testWidgets('time field opens a time picker and stores HH:mm', (
    tester,
  ) async {
    final controller = TextEditingController();

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DateTimePickerTextFormField(
            controller: controller,
            labelText: 'End time',
            type: PickerFieldType.time,
            decoration: const InputDecoration(),
          ),
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.access_time));
    await tester.pumpAndSettle();
    expect(find.byType(TimePickerDialog), findsOneWidget);

    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();

    expect(controller.text, matches(RegExp(r'^\d{2}:\d{2}$')));
    controller.dispose();
  });
}
