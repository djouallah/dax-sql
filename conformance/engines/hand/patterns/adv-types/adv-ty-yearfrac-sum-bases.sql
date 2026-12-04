-- YEARFRAC from order to delivery as Excel computes it in each basis: 0 US 30/360, 1 actual over
-- the year's length (366 when a February 29 is in the span or the one year is leap; the average
-- year length when over a year), 2 actual/360, 3 actual/365, 4 European 30/360.
WITH s AS (SELECT least("Order Date", "Delivery Date") AS a, greatest("Order Date", "Delivery Date") AS b FROM Sales),
p AS (SELECT a, b, year(a) AS y1, month(a) AS m1, day(a) AS d1, year(b) AS y2, month(b) AS m2, day(b) AS d2,
             (month(a) = 2 AND day(a) = day(last_day(a))) AS lf1, (month(b) = 2 AND day(b) = day(last_day(b))) AS lf2 FROM s),
u AS (SELECT *,
        CASE WHEN d1 = 31 AND d2 = 31 THEN 30 WHEN d1 = 31 THEN 30 WHEN lf1 AND lf2 THEN 30 WHEN lf1 THEN 30 ELSE d1 END AS ud1,
        CASE WHEN d1 = 31 AND d2 = 31 THEN 30 WHEN d1 = 31 THEN d2 WHEN d1 = 30 AND d2 = 31 THEN 30 WHEN lf1 AND lf2 THEN 30 ELSE d2 END AS ud2
      FROM p),
f AS (SELECT *,
        ((y2 - y1) * 360 + (m2 - m1) * 30 + (ud2 - ud1)) / 360.0 AS b0,
        CASE WHEN b <= (a + INTERVAL 1 YEAR)::DATE THEN
               (b - a) / CASE WHEN y1 = y2 AND (y1 % 4 = 0 AND (y1 % 100 <> 0 OR y1 % 400 = 0)) THEN 366.0
                              WHEN EXISTS (SELECT 1 FROM range(y1, y2 + 1) t(y)
                                           WHERE (y % 4 = 0 AND (y % 100 <> 0 OR y % 400 = 0)) AND (make_date(y::INT, 3, 1) - 1) BETWEEN a AND b) THEN 366.0
                              ELSE 365.0 END
             ELSE (b - a) / ((make_date(y2 + 1, 1, 1) - make_date(y1, 1, 1)) / (y2 - y1 + 1.0)) END AS b1,
        (b - a) / 360.0 AS b2, (b - a) / 365.0 AS b3,
        ((y2 - y1) * 360 + (m2 - m1) * 30 + (least(d2, 30) - least(d1, 30))) / 360.0 AS b4
      FROM u)
SELECT round(sum(b0), 6), round(sum(b1), 6), round(sum(b2), 6), round(sum(b3), 6), round(sum(b4), 6) FROM f
