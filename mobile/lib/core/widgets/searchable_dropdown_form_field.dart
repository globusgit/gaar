import 'package:flutter/material.dart';

class SearchableDropdownOption<T> {
  const SearchableDropdownOption({
    required this.value,
    required this.label,
    this.child,
  });

  final T value;
  final String label;
  final Widget? child;
}

class SearchableDropdownFormField<T> extends StatelessWidget {
  const SearchableDropdownFormField({
    super.key,
    required this.options,
    required this.initialValue,
    required this.decoration,
    this.onChanged,
    this.validator,
    this.enabled = true,
    this.searchHint,
  });

  final List<SearchableDropdownOption<T>> options;
  final T? initialValue;
  final InputDecoration decoration;
  final ValueChanged<T?>? onChanged;
  final FormFieldValidator<T>? validator;
  final bool enabled;
  final String? searchHint;

  @override
  Widget build(BuildContext context) => FormField<T>(
    initialValue: initialValue,
    validator: validator,
    builder: (field) {
      final selectedOption = options
          .cast<SearchableDropdownOption<T>?>()
          .firstWhere(
            (option) => option?.value == field.value,
            orElse: () => null,
          );

      return InkWell(
        onTap: enabled
            ? () async {
                final selected = await showModalBottomSheet<T>(
                  context: context,
                  isScrollControlled: true,
                  builder: (sheetContext) => _SearchableOptionsSheet<T>(
                    options: options,
                    selectedValue: field.value,
                    searchHint:
                        searchHint ??
                        'Search ${decoration.labelText ?? 'options'}...',
                  ),
                );
                if (selected == null) return;
                field.didChange(selected);
                onChanged?.call(selected);
              }
            : null,
        child: InputDecorator(
          decoration: decoration.copyWith(
            enabled: enabled,
            errorText: field.errorText,
          ),
          isEmpty: selectedOption == null,
          child: Row(
            children: [
              Expanded(
                child:
                    selectedOption?.child ??
                    Text(
                      selectedOption?.label ?? decoration.hintText ?? '',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: selectedOption == null
                            ? Theme.of(context).hintColor
                            : null,
                      ),
                    ),
              ),
              const Icon(Icons.arrow_drop_down),
            ],
          ),
        ),
      );
    },
  );
}

class _SearchableOptionsSheet<T> extends StatefulWidget {
  const _SearchableOptionsSheet({
    required this.options,
    required this.selectedValue,
    required this.searchHint,
  });

  final List<SearchableDropdownOption<T>> options;
  final T? selectedValue;
  final String searchHint;

  @override
  State<_SearchableOptionsSheet<T>> createState() =>
      _SearchableOptionsSheetState<T>();
}

class _SearchableOptionsSheetState<T>
    extends State<_SearchableOptionsSheet<T>> {
  final _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final query = _searchController.text.trim().toLowerCase();
    final filteredOptions = widget.options
        .where((option) => option.label.toLowerCase().contains(query))
        .toList();
    final screenHeight = MediaQuery.sizeOf(context).height;

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: screenHeight * .75),
          child: Material(
            color: Theme.of(context).colorScheme.surface,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                  child: TextField(
                    controller: _searchController,
                    autofocus: true,
                    decoration: InputDecoration(
                      prefixIcon: const Icon(Icons.search),
                      hintText: widget.searchHint,
                      suffixIcon: _searchController.text.isEmpty
                          ? null
                          : IconButton(
                              onPressed: () {
                                _searchController.clear();
                                setState(() {});
                              },
                              icon: const Icon(Icons.clear),
                            ),
                    ),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
                Flexible(
                  child: filteredOptions.isEmpty
                      ? const Center(child: Text('No matching options'))
                      : ListView.builder(
                          shrinkWrap: true,
                          itemCount: filteredOptions.length,
                          itemBuilder: (context, index) {
                            final option = filteredOptions[index];
                            final selected =
                                option.value == widget.selectedValue;
                            return ListTile(
                              title: option.child ?? Text(option.label),
                              trailing: selected
                                  ? const Icon(Icons.check)
                                  : null,
                              onTap: () =>
                                  Navigator.of(context).pop(option.value),
                            );
                          },
                        ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
