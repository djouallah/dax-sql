-- By fiscal year (July to June; fiscal year N ends on June 30 of N): its sales, its first and last
-- dates in the Date table, the days of the previous and next fiscal years there, the next one's
-- sales, and the stock on hand on the day before it starts.
WITH fy AS (SELECT "Fiscal Year" AS fy, make_date("Fiscal Year" - 1, 7, 1) AS lo, make_date("Fiscal Year", 6, 30) AS hi
            FROM "Date" GROUP BY ALL),
s AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS a FROM Sales),
g AS (
  SELECT fy.fy,
    (SELECT sum(a) FROM s WHERE d BETWEEN lo AND hi) AS sales,
    (SELECT min(Date) FROM "Date" WHERE Date BETWEEN lo AND hi) AS st,
    (SELECT max(Date) FROM "Date" WHERE Date BETWEEN lo AND hi) AS en,
    (SELECT nullif(count(*), 0) FROM "Date" WHERE Date BETWEEN CAST(lo - INTERVAL 1 YEAR AS DATE) AND CAST(hi - INTERVAL 1 YEAR AS DATE)) AS pd,
    (SELECT nullif(count(*), 0) FROM "Date" WHERE Date BETWEEN CAST(lo + INTERVAL 1 YEAR AS DATE) AND CAST(hi + INTERVAL 1 YEAR AS DATE)) AS nd,
    (SELECT sum(a) FROM s WHERE d BETWEEN CAST(lo + INTERVAL 1 YEAR AS DATE) AND CAST(hi + INTERVAL 1 YEAR AS DATE)) AS ns,
    (SELECT sum("On Hand") FROM Inventory i WHERE i.Date = CAST(lo - INTERVAL 1 DAY AS DATE)
       AND i.Date IN (SELECT Date FROM "Date")) AS oh
  FROM fy)
SELECT * FROM g
ORDER BY fy
