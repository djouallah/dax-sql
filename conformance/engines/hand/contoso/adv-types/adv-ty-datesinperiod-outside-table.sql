-- DATESINPERIOD: forward [start, start + n), back (start - n, start], of the column's dates; a start before
-- the column's first date moves to it, a start the column does not have (in a gap or past its end) gives nothing.
WITH o AS (SELECT "Date" AS d FROM "Date")
SELECT
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2025-01-15' < min(d) THEN min(d) WHEN DATE '2025-01-15' IN (SELECT d FROM o) THEN DATE '2025-01-15' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) MONTH ELSE d > st + INTERVAL (-1) MONTH AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2022-12-15' < min(d) THEN min(d) WHEN DATE '2022-12-15' IN (SELECT d FROM o) THEN DATE '2022-12-15' END AS st FROM o) s
  WHERE CASE WHEN 1 >= 0 THEN d >= st AND d < st + INTERVAL (1) MONTH ELSE d > st + INTERVAL (1) MONTH AND d <= st END)
,
(SELECT min(d) FROM o, (SELECT CASE WHEN DATE '2025-01-15' < min(d) THEN min(d) WHEN DATE '2025-01-15' IN (SELECT d FROM o) THEN DATE '2025-01-15' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) MONTH ELSE d > st + INTERVAL (-1) MONTH AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2030-01-01' < min(d) THEN min(d) WHEN DATE '2030-01-01' IN (SELECT d FROM o) THEN DATE '2030-01-01' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) YEAR ELSE d > st + INTERVAL (-1) YEAR AND d <= st END)
