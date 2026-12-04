-- per calculation item and city (Customer's blank row with the blank city): sales lines without a ship
-- date; PY the 2023 orders (the year before the calendar), YTD the last year's, the others the measure as is
WITH s AS (
  SELECT c.City, s."Order Date" AS od
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  WHERE s."Ship Date" IS NULL
),
dt AS (SELECT "Date" AS d FROM "Date"),
all_py AS (SELECT d FROM dt WHERE d IN (SELECT d - INTERVAL 1 YEAR FROM dt)),
all_ytd AS (SELECT d FROM dt WHERE year(d) = year((SELECT MAX(d) FROM dt))),
g AS (
  SELECT 'Current' AS item, City, COUNT(*) AS n FROM s GROUP BY City
  UNION ALL SELECT 'PY', City, COUNT(*) FROM s WHERE od IN (SELECT d FROM all_py) GROUP BY City
  UNION ALL SELECT 'YTD', City, COUNT(*) FROM s WHERE od IN (SELECT d FROM all_ytd) GROUP BY City
  UNION ALL SELECT 'Shipped', City, COUNT(*) FROM s GROUP BY City
  UNION ALL SELECT 'Per Customer', City, COUNT(*) FROM s GROUP BY City
)
SELECT item, City, n FROM g
