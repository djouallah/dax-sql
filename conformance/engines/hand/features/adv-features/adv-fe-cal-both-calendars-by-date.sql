WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
dd AS (SELECT d.*, LAG(d."Date") OVER (ORDER BY d."Date") AS prev_d FROM "Date" d),
r AS (
  SELECT dd."Date",
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Year" = dd."Year" AND x."Date" <= dd."Date") AS ytd,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Week Year" = dd."Week Year" AND x."Date" <= dd."Date") AS wytd,
    (SELECT amt FROM s WHERE s."Date" = dd.prev_d) AS greg_pd,
    (SELECT amt FROM s WHERE s."Date" = dd.prev_d) AS iso_pd
  FROM dd WHERE dd."Date" BETWEEN DATE '2024-12-30' AND DATE '2025-01-02'
)
SELECT * FROM r WHERE COALESCE(ytd, wytd, greg_pd, iso_pd) IS NOT NULL ORDER BY "Date"
