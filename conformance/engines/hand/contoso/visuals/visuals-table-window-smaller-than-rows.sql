WITH f AS (
  SELECT d.Year, d.Month, s.Amount
  FROM Sales s LEFT JOIN "Date" d ON d.Date = s.OrderDate
), g AS (
  SELECT Year, Month, GROUPING(Year) = 1 AS gt, GROUPING(Month) = 1 AS mt, SUM(Amount) AS sales
  FROM f GROUP BY ROLLUP (Year, Month)
)
SELECT Year, Month, gt, mt, sales FROM g WHERE sales IS NOT NULL
ORDER BY gt DESC, Year NULLS FIRST, mt DESC, Month NULLS FIRST
LIMIT 4
