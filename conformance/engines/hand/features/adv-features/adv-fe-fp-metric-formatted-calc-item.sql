-- Grouped by Metric, one metric picked: Metric switches to its measure. The Fmt items apply to the
-- Metric measure only (no format string): Format String is blank, Formatted the general number,
-- Thousands divides by 1000 (Sales Amount and Margin are fixed decimals: four places).
WITH metric AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS t(metric, ord)),
t AS (SELECT SUM(Amount) AS amt, SUM(Quantity) AS qty, SUM(Cost) AS cost FROM Sales),
v AS (SELECT m.ord, m.metric, CAST(CASE m.ord WHEN 0 THEN amt WHEN 1 THEN qty ELSE amt - cost END AS DOUBLE) AS v FROM metric AS m, t)
SELECT ord, metric, v, NULL AS fmt,
  CASE WHEN v = trunc(v) THEN CAST(CAST(v AS BIGINT) AS VARCHAR) ELSE CAST(v AS VARCHAR) END AS formatted,
  CASE WHEN ord = 1 THEN v / 1000 ELSE CAST(round(CAST(v / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE) END AS thousands
FROM v ORDER BY ord
