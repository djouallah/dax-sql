-- the Metric parameter (a calculated table, no blank row): with no ORDERBY, the column's own text order
WITH m AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS t(metric, ord))
SELECT metric,
  row_number() OVER (ORDER BY lower(metric)) AS rn,
  first_value(metric) OVER (ORDER BY lower(metric) ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS first,
  lead(metric) OVER (ORDER BY lower(metric)) AS next
FROM m ORDER BY lower(metric)
