-- by the months of 2024: Sales Amount from the year's start to the month's last date: a June-end year (fy),
-- calendar with red products (red), June-end with red products (both); all-blank months dropped
WITH m AS (SELECT "Month", CAST(max("Date") AS DATE) AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY "Month"),
s AS (SELECT CAST(s.OrderDate AS DATE) AS d, s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey),
y AS (SELECT "Month", hi, CAST(date_trunc('year', hi) AS DATE) AS cal,
             make_date(CAST(year(hi) - CASE WHEN month(hi) <= 6 THEN 1 ELSE 0 END AS INTEGER), 7, 1) AS fis FROM m),
r AS (
  SELECT "Month",
    (SELECT sum(Amount) FROM s WHERE d BETWEEN fis AND hi) AS fy,
    (SELECT sum(Amount) FROM s WHERE d BETWEEN cal AND hi AND Color = 'Red') AS red,
    (SELECT sum(Amount) FROM s WHERE d BETWEEN fis AND hi AND Color = 'Red') AS both_
  FROM y)
SELECT * FROM r WHERE coalesce(fy, red, both_) IS NOT NULL ORDER BY "Month"
