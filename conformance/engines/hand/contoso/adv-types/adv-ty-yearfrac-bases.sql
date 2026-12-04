-- YEARFRAC (Excel's algorithm): dates ordered first; basis 0 US 30/360 (end-of-February rules),
-- 1 actual/actual (one year: 365 or 366 when a 29 February falls in the span; longer: the average
-- length of the years spanned), 2 actual/360, 3 actual/365, 4 European 30/360.
WITH p(k, a, z, b) AS (VALUES ('b0', DATE '2024-01-31', DATE '2024-03-31', 0), ('b1', DATE '2024-01-31', DATE '2024-03-31', 1),
  ('b2', DATE '2024-01-31', DATE '2024-03-31', 2), ('b3', DATE '2024-01-31', DATE '2024-03-31', 3),
  ('b4', DATE '2024-01-31', DATE '2024-03-31', 4), ('rev', DATE '2024-03-31', DATE '2024-01-31', 1),
  ('rev0', DATE '2024-03-31', DATE '2024-01-31', 0)),
d AS (
  SELECT k, b, least(a, z) AS s, greatest(a, z) AS e FROM p),
c AS (
  SELECT *, year(s) AS y1, month(s) AS m1, day(s) AS d1, year(e) AS y2, month(e) AS m2, day(e) AS d2,
         date_diff('day', s, e) AS n,
         s = last_day(s) AND month(s) = 2 AS sfeb, e = last_day(e) AND month(e) = 2 AS efeb
  FROM d),
r AS (
  SELECT k,
    CASE b
      WHEN 0 THEN ((y2 - y1) * 360 + (m2 - m1) * 30
        + CASE WHEN d1 = 31 AND d2 = 31 THEN 0
               WHEN d1 = 31 THEN d2 - 30
               WHEN d1 = 30 AND d2 = 31 THEN 0
               WHEN sfeb AND efeb THEN 0
               WHEN sfeb THEN d2 - 30
               ELSE d2 - d1 END) / 360.0
      WHEN 1 THEN
        CASE WHEN y1 = y2 OR (y2 = y1 + 1 AND (m1 > m2 OR (m1 = m2 AND d1 >= d2))) THEN
               n / CASE WHEN (y1 = y2 AND date_diff('day', make_date(y1, 1, 1), make_date(y1 + 1, 1, 1)) = 366)
                           OR EXISTS (SELECT 1 FROM range(y1, y2 + 1) yy(y)
                                      WHERE day(last_day(make_date(y::INTEGER, 2, 1))) = 29
                                        AND make_date(y::INTEGER, 3, 1) - 1 BETWEEN s AND e)
                        THEN 366.0 ELSE 365.0 END
             ELSE n / (date_diff('day', make_date(y1, 1, 1), make_date(y2 + 1, 1, 1)) / (y2 - y1 + 1.0)) END
      WHEN 2 THEN n / 360.0
      WHEN 3 THEN n / 365.0
      WHEN 4 THEN ((y2 - y1) * 360 + (m2 - m1) * 30 + least(d2, 30) - least(d1, 30)) / 360.0
    END AS v
  FROM c)
SELECT (SELECT v FROM r WHERE k = 'b0'), (SELECT v FROM r WHERE k = 'b1'), (SELECT v FROM r WHERE k = 'b2'),
  (SELECT v FROM r WHERE k = 'b3'), (SELECT v FROM r WHERE k = 'b4'), (SELECT v FROM r WHERE k = 'rev'), (SELECT v FROM r WHERE k = 'rev0')
