import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:mobile/core/theme/app_theme.dart';

// Same palette (and order) as the web Reports page pie chart.
const _pieColors = <Color>[
  Color(0xFF0E7490),
  Color(0xFFF59E0B),
  Color(0xFF10B981),
  Color(0xFF6366F1),
  Color(0xFFEF4444),
  Color(0xFF8B5CF6),
  Color(0xFF14B8A6),
  Color(0xFFF97316),
  Color(0xFFEC4899),
  Color(0xFF64748B),
];

const _toggleActive = Color(0xFF155E75); // cyan-800 on the web

class _PieMetric {
  const _PieMetric(this.key, this.label, this.currency);
  final String key;
  final String label;
  final bool currency;
}

class _PieSlice {
  const _PieSlice({
    required this.name,
    required this.count,
    required this.value,
    required this.fraction,
    required this.color,
  });
  final String name;
  final int count;
  final double value;
  final double fraction;
  final Color color;
}

/// Slices of the pie, built exactly like the web `BreakdownPieCard`:
/// value of the chosen metric > 0, sorted high to low, share of the total.
class _PieModel {
  _PieModel._(this.metrics, this.metric, this.slices, this.total);

  final List<_PieMetric> metrics;
  final _PieMetric metric;
  final List<_PieSlice> slices;
  final double total;

  static _PieModel? build(
    List<Map<String, dynamic>> data,
    Map<String, dynamic> meta,
    String metricKey,
  ) {
    final rawMetrics = meta['metrics'];
    final metrics = <_PieMetric>[
      if (rawMetrics is List)
        for (final m in rawMetrics.whereType<Map>())
          _PieMetric(
            m['key']?.toString() ?? '',
            m['label']?.toString() ?? '',
            m['currency'] == true,
          ),
    ];
    if (metrics.isEmpty) return null;
    final metric = metrics.firstWhere(
      (m) => m.key == metricKey,
      orElse: () => metrics.first,
    );

    final rows = <({String name, int count, double value})>[];
    for (final d in data) {
      final raw = d[metric.key];
      final value = raw is num
          ? raw.toDouble()
          : (double.tryParse(raw?.toString() ?? '') ?? 0);
      if (value <= 0) continue;
      final name = d['name']?.toString() ?? '';
      rows.add((
        name: name.isEmpty ? '—' : name,
        count: (d['count'] as num?)?.toInt() ?? 0,
        value: value,
      ));
    }
    rows.sort((a, b) => b.value.compareTo(a.value));
    final total = rows.fold<double>(0, (sum, r) => sum + r.value);
    final slices = <_PieSlice>[
      for (var i = 0; i < rows.length; i++)
        _PieSlice(
          name: rows[i].name,
          count: rows[i].count,
          value: rows[i].value,
          fraction: total > 0 ? rows[i].value / total : 0,
          color: _pieColors[i % _pieColors.length],
        ),
    ];
    return _PieModel._(metrics, metric, slices, total);
  }

  String format(num n) {
    final text = NumberFormat('#,##0.###', 'en_IN').format(n);
    return metric.currency ? '₹$text' : text;
  }
}

String _percent(double fraction) => '${(fraction * 100).toStringAsFixed(1)}%';

/// Pie chart card for the Reports module (mobile version of the web card).
/// Tap a slice or a legend row to highlight it; use the expand button for the
/// full-screen view with the complete table.
class BreakdownPieCard extends StatefulWidget {
  const BreakdownPieCard({
    super.key,
    required this.data,
    required this.meta,
    required this.metricKey,
    required this.onMetricChange,
  });

  final List<Map<String, dynamic>> data;
  final Map<String, dynamic> meta;
  final String metricKey;
  final ValueChanged<String> onMetricChange;

  @override
  State<BreakdownPieCard> createState() => _BreakdownPieCardState();
}

class _BreakdownPieCardState extends State<BreakdownPieCard> {
  int? _selected;

  void _select(int? index) =>
      setState(() => _selected = index == _selected ? null : index);

  @override
  Widget build(BuildContext context) {
    final model = _PieModel.build(widget.data, widget.meta, widget.metricKey);
    if (model == null) return const SizedBox.shrink();
    final title = widget.meta['title']?.toString() ?? 'Breakdown';
    final slices = model.slices;
    final selected = (_selected != null && _selected! < slices.length)
        ? _selected
        : null;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        border: Border.all(color: AppTheme.divider),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.textSecondary,
                  ),
                ),
              ),
              if (slices.isNotEmpty)
                IconButton(
                  tooltip: 'Enlarge',
                  visualDensity: VisualDensity.compact,
                  icon: const Icon(Icons.open_in_full_rounded, size: 20),
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => BreakdownPieDetailPage(
                        data: widget.data,
                        meta: widget.meta,
                        metricKey: model.metric.key,
                        onMetricChange: widget.onMetricChange,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          if (model.metrics.length > 1) ...[
            const SizedBox(height: 4),
            _MetricToggle(
              metrics: model.metrics,
              selectedKey: model.metric.key,
              onChanged: widget.onMetricChange,
            ),
          ],
          if (slices.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Center(
                child: Text(
                  'No data for the selected filters',
                  style: TextStyle(color: AppTheme.textTertiary, fontSize: 13),
                ),
              ),
            )
          else ...[
            const SizedBox(height: 12),
            Center(
              child: _PieChart(
                slices: slices,
                selected: selected,
                size: 190,
                onSelect: _select,
              ),
            ),
            const SizedBox(height: 8),
            Center(
              child: Text(
                selected == null
                    ? 'Tap a slice to see its value'
                    : '${slices[selected].name}: ${model.format(slices[selected].value)} '
                          '(${_percent(slices[selected].fraction)})',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: selected == null
                      ? FontWeight.w400
                      : FontWeight.w700,
                  color: selected == null
                      ? AppTheme.textTertiary
                      : AppTheme.textPrimary,
                ),
              ),
            ),
            const SizedBox(height: 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 200),
              child: ListView.builder(
                shrinkWrap: true,
                padding: EdgeInsets.zero,
                itemCount: slices.length,
                itemBuilder: (context, i) {
                  final s = slices[i];
                  return InkWell(
                    borderRadius: BorderRadius.circular(6),
                    onTap: () => _select(i),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: selected == i
                            ? AppTheme.surfaceVariant
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Row(
                        children: [
                          _Dot(color: s.color, size: 10),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              s.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppTheme.textPrimary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            _percent(s.fraction),
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppTheme.textTertiary,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            model.format(s.value),
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Full-screen version of the pie chart (the web "big pop-up"), with a back
/// button and the complete Name / Records / Share / value table.
class BreakdownPieDetailPage extends StatefulWidget {
  const BreakdownPieDetailPage({
    super.key,
    required this.data,
    required this.meta,
    required this.metricKey,
    required this.onMetricChange,
  });

  final List<Map<String, dynamic>> data;
  final Map<String, dynamic> meta;
  final String metricKey;
  final ValueChanged<String> onMetricChange;

  @override
  State<BreakdownPieDetailPage> createState() => _BreakdownPieDetailPageState();
}

class _BreakdownPieDetailPageState extends State<BreakdownPieDetailPage> {
  late String _metricKey = widget.metricKey;
  int? _selected;

  void _select(int? index) =>
      setState(() => _selected = index == _selected ? null : index);

  @override
  Widget build(BuildContext context) {
    final model = _PieModel.build(widget.data, widget.meta, _metricKey);
    final title = widget.meta['title']?.toString() ?? 'Breakdown';
    final slices = model?.slices ?? const <_PieSlice>[];
    final selected = (_selected != null && _selected! < slices.length)
        ? _selected
        : null;
    final chartSize = math.min(MediaQuery.sizeOf(context).width - 64, 320.0);

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        backgroundColor: AppTheme.primary,
        elevation: 0,
      ),
      body: model == null
          ? const Center(child: Text('No data for the selected filters'))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text.rich(
                  TextSpan(
                    style: const TextStyle(
                      fontSize: 13,
                      color: AppTheme.textSecondary,
                    ),
                    children: [
                      TextSpan(text: '${model.metric.label} total: '),
                      TextSpan(
                        text: model.format(model.total),
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      TextSpan(
                        text:
                            ' · ${slices.length} ${slices.length == 1 ? 'group' : 'groups'}',
                      ),
                    ],
                  ),
                ),
                if (model.metrics.length > 1) ...[
                  const SizedBox(height: 10),
                  _MetricToggle(
                    metrics: model.metrics,
                    selectedKey: model.metric.key,
                    onChanged: (key) {
                      setState(() => _metricKey = key);
                      widget.onMetricChange(key);
                    },
                  ),
                ],
                const SizedBox(height: 16),
                if (slices.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 40),
                    child: Center(child: Text('No data for the selected filters')),
                  )
                else ...[
                  Center(
                    child: _PieChart(
                      slices: slices,
                      selected: selected,
                      size: chartSize,
                      onSelect: _select,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    decoration: BoxDecoration(
                      color: AppTheme.surface,
                      border: Border.all(color: AppTheme.divider),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      children: [
                        Container(
                          color: AppTheme.surfaceVariant,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          child: Row(
                            children: [
                              const Expanded(child: _HeaderCell('Name')),
                              const SizedBox(
                                width: 54,
                                child: _HeaderCell('Records', right: true),
                              ),
                              const SizedBox(
                                width: 54,
                                child: _HeaderCell('Share', right: true),
                              ),
                              SizedBox(
                                width: 92,
                                child: _HeaderCell(
                                  model.metric.label,
                                  right: true,
                                ),
                              ),
                            ],
                          ),
                        ),
                        for (var i = 0; i < slices.length; i++)
                          InkWell(
                            onTap: () => _select(i),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: selected == i
                                    ? AppTheme.surfaceVariant
                                    : Colors.transparent,
                                border: const Border(
                                  top: BorderSide(color: AppTheme.divider),
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Row(
                                      children: [
                                        _Dot(color: slices[i].color, size: 12),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            slices[i].name,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13,
                                              color: AppTheme.textPrimary,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  SizedBox(
                                    width: 54,
                                    child: Text(
                                      '${slices[i].count}',
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 54,
                                    child: Text(
                                      _percent(slices[i].fraction),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 92,
                                    child: Text(
                                      model.format(slices[i].value),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w700,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
    );
  }
}

class _HeaderCell extends StatelessWidget {
  const _HeaderCell(this.text, {this.right = false});
  final String text;
  final bool right;

  @override
  Widget build(BuildContext context) => Text(
    text,
    maxLines: 1,
    overflow: TextOverflow.ellipsis,
    textAlign: right ? TextAlign.right : TextAlign.left,
    style: const TextStyle(
      fontSize: 12,
      fontWeight: FontWeight.w700,
      color: AppTheme.textSecondary,
    ),
  );
}

class _Dot extends StatelessWidget {
  const _Dot({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(color: color, shape: BoxShape.circle),
  );
}

/// Count / Amount style switch (only shown when the pie can be sized by more
/// than one value), same as the web toggle.
class _MetricToggle extends StatelessWidget {
  const _MetricToggle({
    required this.metrics,
    required this.selectedKey,
    required this.onChanged,
  });

  final List<_PieMetric> metrics;
  final String selectedKey;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.centerLeft,
    child: Container(
      decoration: BoxDecoration(
        border: Border.all(color: AppTheme.divider),
        borderRadius: BorderRadius.circular(8),
      ),
      clipBehavior: Clip.antiAlias,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final m in metrics)
            InkWell(
              onTap: () => onChanged(m.key),
              child: Container(
                color: m.key == selectedKey ? _toggleActive : AppTheme.surface,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 7,
                ),
                child: Text(
                  m.label,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: m.key == selectedKey
                        ? Colors.white
                        : AppTheme.textSecondary,
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
  );
}

class _PieChart extends StatelessWidget {
  const _PieChart({
    required this.slices,
    required this.selected,
    required this.size,
    required this.onSelect,
  });

  final List<_PieSlice> slices;
  final int? selected;
  final double size;
  final ValueChanged<int?> onSelect;

  // Radius is 56 of a 120 box on the web (viewBox 0 0 120 120).
  double get _radius => size / 2 * 56 / 60;

  int? _sliceAt(Offset p) {
    final dx = p.dx - size / 2;
    final dy = p.dy - size / 2;
    if (math.sqrt(dx * dx + dy * dy) > _radius) return null;
    // Slices run clockwise from 12 o'clock.
    final angle = (math.atan2(dy, dx) + math.pi / 2) % (2 * math.pi);
    var acc = 0.0;
    for (var i = 0; i < slices.length; i++) {
      acc += slices[i].fraction * 2 * math.pi;
      if (angle < acc) return i;
    }
    return slices.isEmpty ? null : slices.length - 1;
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (details) => onSelect(_sliceAt(details.localPosition)),
      child: CustomPaint(painter: _PiePainter(slices, selected)),
    ),
  );
}

class _PiePainter extends CustomPainter {
  _PiePainter(this.slices, this.selected);

  final List<_PieSlice> slices;
  final int? selected;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final radius = size.width / 2 * 56 / 60;
    final rect = Rect.fromCircle(center: center, radius: radius);
    final strokeWidth = size.width / 120;
    var start = -math.pi / 2;

    for (var i = 0; i < slices.length; i++) {
      final slice = slices[i];
      final alpha = selected == null || selected == i ? 1.0 : 0.45;
      final fill = Paint()
        ..style = PaintingStyle.fill
        ..color = slice.color.withValues(alpha: alpha);
      final line = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..color = Colors.white;

      if (slice.fraction >= 0.9999) {
        // A single slice is a full circle.
        canvas.drawCircle(center, radius, fill);
        canvas.drawCircle(center, radius, line);
      } else {
        final sweep = slice.fraction * 2 * math.pi;
        canvas.drawArc(rect, start, sweep, true, fill);
        canvas.drawArc(rect, start, sweep, true, line);
        start += sweep;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _PiePainter old) =>
      old.slices != slices || old.selected != selected;
}