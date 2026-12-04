-- For each other product: its orders that also hold a Road Bike A line.
WITH op AS (
  SELECT DISTINCT s."Order Number" AS o, p.Product FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
a AS (SELECT o FROM op WHERE Product = 'Road Bike A')
SELECT Product, count(DISTINCT o) FROM op
WHERE Product <> 'Road Bike A' AND o IN (SELECT o FROM a)
GROUP BY Product
