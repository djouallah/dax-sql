-- By date in 2025-W02 under Working Day = TRUE, the ISO week calendar: TOTALWTD (the dates of the
-- date's week up to it) and DATEADD a week back (the date at the same position in the previous week of
-- the calendar table's sequence, Date's blank row first).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi,
                  row_number() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week", "Working Day" FROM "Date" UNION ALL SELECT NULL, NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM d p JOIN a USING ("Date") WHERE p."Week" = x."Week" AND p."Date" <= x."Date") AS wtd,
    (SELECT sum(amt) FROM d p JOIN a USING ("Date") WHERE p.wi = x.wi - 1 AND p.pos = x.pos) AS pw
  FROM d x WHERE x."Week" = 202502 AND x."Working Day")
SELECT * FROM r WHERE COALESCE(s, wtd, pw) IS NOT NULL ORDER BY "Date"
