-- [Sales PY] with no date filter: the year before the last, per color; the 2 lowest.
WITH py AS (SELECT DISTINCT CAST("Date" - INTERVAL 1 YEAR AS DATE) AS d FROM "Date"),
r AS (SELECT p.Color, sum(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.OrderDate IN (SELECT d FROM py) GROUP BY p.Color)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
