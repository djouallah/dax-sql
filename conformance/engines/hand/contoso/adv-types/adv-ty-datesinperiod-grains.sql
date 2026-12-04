-- DATESINPERIOD: forward [start, start + n), back (start - n, start], of the column's dates; a start before
-- the column's first date moves to it, a start the column does not have (in a gap or past its end) gives nothing.
WITH o AS (SELECT "Date" AS d FROM "Date")
SELECT
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-02-29' < min(d) THEN min(d) WHEN DATE '2024-02-29' IN (SELECT d FROM o) THEN DATE '2024-02-29' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) YEAR ELSE d > st + INTERVAL (-1) YEAR AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-02-29' < min(d) THEN min(d) WHEN DATE '2024-02-29' IN (SELECT d FROM o) THEN DATE '2024-02-29' END AS st FROM o) s
  WHERE CASE WHEN 1 >= 0 THEN d >= st AND d < st + INTERVAL (1) YEAR ELSE d > st + INTERVAL (1) YEAR AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-01-31' < min(d) THEN min(d) WHEN DATE '2024-01-31' IN (SELECT d FROM o) THEN DATE '2024-01-31' END AS st FROM o) s
  WHERE CASE WHEN 1 >= 0 THEN d >= st AND d < st + INTERVAL (1) MONTH ELSE d > st + INTERVAL (1) MONTH AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-05-31' < min(d) THEN min(d) WHEN DATE '2024-05-31' IN (SELECT d FROM o) THEN DATE '2024-05-31' END AS st FROM o) s
  WHERE CASE WHEN -3 >= 0 THEN d >= st AND d < st + INTERVAL (-3) MONTH ELSE d > st + INTERVAL (-3) MONTH AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-01-10' < min(d) THEN min(d) WHEN DATE '2024-01-10' IN (SELECT d FROM o) THEN DATE '2024-01-10' END AS st FROM o) s
  WHERE CASE WHEN -7 >= 0 THEN d >= st AND d < st + INTERVAL (-7) DAY ELSE d > st + INTERVAL (-7) DAY AND d <= st END)
,
(SELECT nullif(count(*), 0) FROM o, (SELECT CASE WHEN DATE '2024-01-10' < min(d) THEN min(d) WHEN DATE '2024-01-10' IN (SELECT d FROM o) THEN DATE '2024-01-10' END AS st FROM o) s
  WHERE CASE WHEN 0 >= 0 THEN d >= st AND d < st + INTERVAL (0) DAY ELSE d > st + INTERVAL (0) DAY AND d <= st END)
,
(SELECT min(d) FROM o, (SELECT CASE WHEN DATE '2024-02-29' < min(d) THEN min(d) WHEN DATE '2024-02-29' IN (SELECT d FROM o) THEN DATE '2024-02-29' END AS st FROM o) s
  WHERE CASE WHEN -1 >= 0 THEN d >= st AND d < st + INTERVAL (-1) YEAR ELSE d > st + INTERVAL (-1) YEAR AND d <= st END)
