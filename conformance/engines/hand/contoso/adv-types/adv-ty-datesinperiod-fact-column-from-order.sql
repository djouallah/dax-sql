-- DATESINPERIOD: forward [start, start + n), back (start - n, start], of the column's dates; a start before
-- the column's first date moves to it, a start the column does not have (in a gap or past its end) gives nothing.
WITH o AS (SELECT DISTINCT OrderDate AS d FROM Sales)
SELECT
(SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM o, (SELECT CASE WHEN DATE '2023-02-20' < min(d) THEN min(d) WHEN DATE '2023-02-20' IN (SELECT d FROM o) THEN DATE '2023-02-20' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) MONTH ELSE d > st + INTERVAL (-1) MONTH AND d <= st END)
,
(SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM o, (SELECT CASE WHEN DATE '2023-02-20' < min(d) THEN min(d) WHEN DATE '2023-02-20' IN (SELECT d FROM o) THEN DATE '2023-02-20' END AS st FROM o) s
  WHERE CASE WHEN 1 >= 0 THEN d >= st AND d < st + INTERVAL (1) MONTH ELSE d > st + INTERVAL (1) MONTH AND d <= st END)
,
(SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM o, (SELECT CASE WHEN DATE '2022-12-01' < min(d) THEN min(d) WHEN DATE '2022-12-01' IN (SELECT d FROM o) THEN DATE '2022-12-01' END AS st FROM o) s
  WHERE CASE WHEN 2 >= 0 THEN d >= st AND d < st + INTERVAL (2) MONTH ELSE d > st + INTERVAL (2) MONTH AND d <= st END)
