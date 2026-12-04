-- Sales Local (no format string of its own) = [Sales Amount]: it takes that measure's format string
WITH t AS (SELECT SUM("Amount") AS v, '#,##0.00' AS fs FROM "Sales")
SELECT * FROM (
  SELECT 0 AS ord, 'Value' AS fmt, v::VARIANT AS val FROM t
  UNION ALL SELECT 1, 'Format String', fs::VARIANT FROM t
  UNION ALL SELECT 2, 'Formatted', format('{:,.2f}', v)::VARIANT FROM t
  UNION ALL SELECT 3, 'Thousands', (v / 1000)::VARIANT FROM t) x
ORDER BY ord
