-- ACCRINT(issue, first interest, settlement, rate, par, frequency, basis, calc method), the way
-- Power BI computes it: par * rate / frequency times a sum of coupon periods. The coupon dates step
-- from the first interest date by 12 / frequency months (month ends kept when it is one). The last
-- term is the days from the later of issue and the coupon date before settlement (with calc
-- method FALSE or a settlement before the first interest date: the date one period before the
-- first interest date) to settlement, over the length of the period that ends at the first
-- interest date. Each earlier period up to that coupon date counts 1 when issue is on or before its
-- start, or its days from issue over its length when issue falls inside it. Days and lengths by
-- basis: 0 30/360 US (length 360 / frequency), 1 actual (actual length), 2 actual (360 /
-- frequency), 3 actual (365 / frequency).
WITH params(col, issue, fi, settle, rate, par, freq, basis, method) AS (VALUES
  ('false after', DATE '2020-01-15', DATE '2020-04-15', DATE '2021-02-01', 0.05, 1000, 4, 0, false),
  ('true after', DATE '2020-01-15', DATE '2020-04-15', DATE '2021-02-01', 0.05, 1000, 4, 0, true),
  ('b2 partial', DATE '2020-02-10', DATE '2020-04-15', DATE '2021-02-01', 0.05, 1000, 4, 2, true),
  ('b3 partial', DATE '2020-02-10', DATE '2020-04-15', DATE '2021-02-01', 0.05, 1000, 2, 3, true),
  ('eom', DATE '2020-01-10', DATE '2020-02-29', DATE '2020-09-15', 0.05, 1000, 2, 1, true)),
p AS (SELECT *, 12 // freq AS m, last_day(fi) = fi AS eom FROM params),
c AS (SELECT p.*, k,
             CASE WHEN eom THEN last_day(fi + to_months(k * m)) ELSE fi + to_months(k * m) END::DATE AS ck,
             CASE WHEN eom THEN last_day(fi + to_months((k + 1) * m)) ELSE fi + to_months((k + 1) * m) END::DATE AS ck1
      FROM p, range(-60, 60) r(k)),
q AS (SELECT col, any_value(issue) AS issue, any_value(settle) AS settle, any_value(basis) AS basis,
             any_value(freq) AS freq, any_value(rate) AS rate, any_value(par) AS par,
             CASE WHEN any_value(settle) > any_value(fi) AND any_value(method)
                  THEN max(ck) FILTER (WHERE k >= 0 AND ck <= settle)
                  ELSE max(ck) FILTER (WHERE k = -1) END AS pcd,
             CASE any_value(basis) WHEN 1 THEN max(datediff('day', ck, ck1)) FILTER (WHERE k = -1)
                  WHEN 3 THEN 365.0 / any_value(freq) ELSE 360.0 / any_value(freq) END AS nl0
      FROM c GROUP BY col),
spans AS (
  SELECT col, greatest(issue, pcd) AS a, settle AS b, nl0 AS len, false AS whole FROM q
  UNION ALL
  SELECT c.col, c.issue, c.ck1, CASE c.basis WHEN 1 THEN datediff('day', c.ck, c.ck1) WHEN 3 THEN 365.0 / c.freq ELSE 360.0 / c.freq END,
         c.issue <= c.ck
  FROM c JOIN q ON q.col = c.col
  WHERE c.ck1 <= q.pcd AND c.ck1 > c.issue),
dd AS (SELECT s.col, s.whole, s.len, q.basis,
              year(a) AS y1, month(a) AS m1, day(a) AS d1, year(b) AS y2, month(b) AS m2, day(b) AS d2,
              month(a) = 2 AND last_day(a) = a AS a_feb_end, month(b) = 2 AND last_day(b) = b AS b_feb_end,
              datediff('day', a, b) AS actual
       FROM spans s JOIN q ON q.col = s.col),
d30 AS (SELECT *, CASE WHEN a_feb_end OR d1 = 31 THEN 30 ELSE d1 END AS e1,
               CASE WHEN a_feb_end AND b_feb_end THEN 30 WHEN d2 = 31 AND (d1 >= 30 OR a_feb_end) THEN 30 ELSE d2 END AS e2
        FROM dd),
terms AS (SELECT col, CASE WHEN whole THEN 1.0
                           ELSE (CASE basis WHEN 0 THEN (y2 - y1) * 360 + (m2 - m1) * 30 + (e2 - e1) ELSE actual END) / len END AS t
          FROM d30),
r AS (SELECT q.col, q.par * q.rate / q.freq * sum(t) AS v FROM q JOIN terms USING (col) GROUP BY q.col, q.par, q.rate, q.freq)
SELECT (SELECT v FROM r WHERE col = 'false after'),
       (SELECT v FROM r WHERE col = 'true after'),
       (SELECT v FROM r WHERE col = 'b2 partial'),
       (SELECT v FROM r WHERE col = 'b3 partial'),
       (SELECT v FROM r WHERE col = 'eom')
