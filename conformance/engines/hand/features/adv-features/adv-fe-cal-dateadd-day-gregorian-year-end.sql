WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
dd AS (SELECT "Date", LAG("Date") OVER (ORDER BY "Date") AS prev_d, LEAD("Date") OVER (ORDER BY "Date") AS next_d FROM "Date"),
r AS (
  SELECT dd."Date",
    (SELECT amt FROM s WHERE s."Date" = dd."Date") AS sales,
    (SELECT amt FROM s WHERE s."Date" = dd.next_d) AS nxt,
    (SELECT amt FROM s WHERE s."Date" = dd.prev_d) AS prv,
    dd.prev_d
  FROM dd WHERE dd."Date" BETWEEN DATE '2024-12-30' AND DATE '2025-01-03'
)
SELECT * FROM r WHERE COALESCE(sales, nxt, prv) IS NOT NULL OR prev_d IS NOT NULL ORDER BY "Date"
