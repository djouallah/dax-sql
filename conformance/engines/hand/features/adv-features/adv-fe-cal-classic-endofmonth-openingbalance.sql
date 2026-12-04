-- column-based: ENDOFMONTH the last date of the month in the table, STARTOFQUARTER the first of the quarter,
-- OPENINGBALANCEMONTH at the previous calendar month's last date in the column, CLOSINGBALANCEMONTH at the month's last date
WITH q AS (SELECT "Date", SUM("Quantity") AS qty FROM "Sales" GROUP BY ALL),
g AS (SELECT "Month", MIN("Date") AS mind, MAX("Date") AS maxd FROM "Date" GROUP BY ALL),
r AS (
  SELECT g."Month",
    (SELECT MAX("Date") FROM "Date" x WHERE date_trunc('month', x."Date") = date_trunc('month', g.maxd)) AS eom,
    (SELECT MIN("Date") FROM "Date" x WHERE date_trunc('quarter', x."Date") = date_trunc('quarter', g.mind)) AS soq,
    (SELECT qty FROM q WHERE q."Date" = (SELECT MAX("Date") FROM "Date" x WHERE date_trunc('month', x."Date") = date_trunc('month', g.mind) - INTERVAL 1 MONTH)) AS opening,
    (SELECT qty FROM q WHERE q."Date" = (SELECT MAX("Date") FROM "Date" x WHERE date_trunc('month', x."Date") = date_trunc('month', g.maxd))) AS closing
  FROM g
)
SELECT * FROM r WHERE COALESCE(CAST(eom AS VARCHAR), CAST(soq AS VARCHAR), CAST(opening AS VARCHAR), CAST(closing AS VARCHAR)) IS NOT NULL ORDER BY "Month"
