import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';

void main() {
  testWidgets('filters fetched options and reports the selected value', (
    tester,
  ) async {
    String? selectedValue;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SearchableDropdownFormField<String>(
            initialValue: '',
            decoration: const InputDecoration(labelText: 'Client'),
            options: const [
              SearchableDropdownOption(value: '', label: 'Select client...'),
              SearchableDropdownOption(value: '1', label: 'Alpha Client'),
              SearchableDropdownOption(value: '2', label: 'Beta Client'),
            ],
            onChanged: (value) => selectedValue = value,
          ),
        ),
      ),
    );

    await tester.tap(find.text('Select client...'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'beta');
    await tester.pumpAndSettle();

    expect(find.text('Alpha Client'), findsNothing);
    expect(find.text('Beta Client'), findsOneWidget);

    await tester.tap(find.text('Beta Client'));
    await tester.pumpAndSettle();

    expect(selectedValue, '2');
    expect(find.text('Beta Client'), findsOneWidget);
  });
}
