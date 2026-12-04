-- ISO year 2024 week 9: each date; the week filtered outside (true); after the transition on the
-- marked date table's key the other Date filters are gone (false), so removing the date filter
-- leaves every Date row; the date's sales.
WITH s AS (SELECT s."Order Date" AS d, SUM(s.Quantity * s."Net Price") AS amt FROM Sales s GROUP BY ALL)
SELECT d."Date", true, false, (SELECT count(*) FROM "Date"), s.amt
FROM "Date" d LEFT JOIN s ON s.d = d."Date"
WHERE d."ISO Year" = 2024 AND d."ISO Week" = 9
ORDER BY d."Date"
