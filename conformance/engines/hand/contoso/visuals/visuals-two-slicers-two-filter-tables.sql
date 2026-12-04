WITH f AS (
  SELECT p.Name, s.Amount
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" d ON d.Date = s.OrderDate
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  WHERE d.Year IN (2023, 2024) AND c.City IN ('Paris', 'Rome')
), keep AS (
  SELECT Name FROM f GROUP BY Name HAVING SUM(Amount) > 100
), g AS (
  SELECT Name, GROUPING(Name) = 1 AS gt, SUM(Amount) AS sales
  FROM f WHERE Name IN (SELECT Name FROM keep) GROUP BY ROLLUP (Name)
)
SELECT Name, gt, sales FROM g WHERE sales IS NOT NULL
ORDER BY gt DESC, Name NULLS FIRST
LIMIT 502
