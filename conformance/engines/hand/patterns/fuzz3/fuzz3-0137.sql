-- Per brand with sales: DISTINCTCOUNT(Day Name) (Product does not filter Date) / AVERAGE(Quantity).
SELECT p.Brand, (SELECT count(DISTINCT "Day Name") FROM "Date") / avg(s.Quantity) AS m0
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Brand
