-- DATEADD of the ISO week calendar 2, 4 and 13 weeks back by week: the weeks of the calendar table's
-- sequence (Date's blank row first), each date against the date at the same position in the week
-- that many weeks before.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi,
                  row_number() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
w AS (SELECT DISTINCT "Week", wi FROM d),
sh AS (SELECT x.wi, k, p."Date" FROM d x JOIN (VALUES (2), (4), (13)) v(k) ON true
       JOIN d p ON p.wi = x.wi - k AND p.pos = x.pos),
r AS (
  SELECT w."Week",
    (SELECT sum(amt) FROM d JOIN a USING ("Date") WHERE d.wi = w.wi) AS s,
    (SELECT sum(amt) FROM sh JOIN a USING ("Date") WHERE sh.wi = w.wi AND k = 2) AS w2,
    (SELECT min("Date") FROM sh WHERE sh.wi = w.wi AND k = 2) AS w2start,
    (SELECT sum(amt) FROM sh JOIN a USING ("Date") WHERE sh.wi = w.wi AND k = 4) AS w4,
    (SELECT sum(amt) FROM sh JOIN a USING ("Date") WHERE sh.wi = w.wi AND k = 13) AS w13
  FROM w)
SELECT * FROM r WHERE s IS NOT NULL OR w2 IS NOT NULL OR w2start IS NOT NULL OR w4 IS NOT NULL OR w13 IS NOT NULL
ORDER BY "Week" NULLS FIRST
