-- 2024, per Time Intelligence ordinal: the High band's sales (customers banded by their 2024 sales).
-- A filter on the ordinal alone selects no calculation item, so none applies; the name set to YTD
-- (alone, with KEEPFILTERS, or with the ordinal removed) gives YTD at the end of 2024, all of 2024, or
-- an empty selection, no item: every column is the 2024 value.
WITH ys AS (SELECT d.Year, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2024 GROUP BY ALL),
v AS (SELECT sum(ys.s) AS cur FROM ys JOIN Segments g ON g.Segment = 'High'
      AND ys.s >= g."Min Sales" AND ys.s < g."Max Sales"),
ti(ord) AS (SELECT DISTINCT ord FROM (VALUES (0), (1), (2), (3), (4), (5)) t(ord))
SELECT ti.ord, v.cur, v.cur, v.cur, v.cur
FROM ti, v WHERE v.cur IS NOT NULL ORDER BY ti.ord
