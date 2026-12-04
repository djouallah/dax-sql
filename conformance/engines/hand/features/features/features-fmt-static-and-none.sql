-- Sales Dollars' static format string and its value in it; Total Cost has none (blank) and FORMAT
-- with none gives the plain number; Sales Short's by its magnitude
WITH t AS (SELECT SUM(Amount) AS amt, SUM(Cost) AS cost FROM Sales)
SELECT '$#,##0' AS dollars,
  '$' || format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE)) AS dollars_formatted,
  CAST(NULL AS VARCHAR) AS no_format,
  regexp_replace(regexp_replace(CAST(cost AS VARCHAR), '(\.\d*?)0+$', '\1'), '\.$', '') AS no_format_formatted,
  CASE WHEN coalesce(amt, 0) >= 1000000 THEN '#,##0,,.0M' WHEN coalesce(amt, 0) >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS short
FROM t
