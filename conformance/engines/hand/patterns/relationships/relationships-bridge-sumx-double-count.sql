-- By category: sales; the sum over accounts of each account's holders' sales (a holder of two
-- accounts counted twice); the sales of customers holding any account (counted once).
WITH f AS (
  SELECT c.Category, s.CustomerKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
     per_account AS (
  SELECT f.Category, SUM(f.amt) AS amt
  FROM (SELECT DISTINCT a.AccountKey, ac.CustomerKey FROM Account a JOIN AccountCustomer ac ON ac.AccountKey = a.AccountKey) x
  JOIN f ON f.CustomerKey = x.CustomerKey GROUP BY f.Category),
     holders AS (
  SELECT Category, SUM(amt) AS amt FROM f
  WHERE CustomerKey IN (SELECT ac.CustomerKey FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey)
  GROUP BY Category)
SELECT t.Category, t.amt, pa.amt, h.amt
FROM (SELECT Category, SUM(amt) AS amt FROM f GROUP BY Category) t
LEFT JOIN per_account pa ON pa.Category = t.Category
LEFT JOIN holders h ON h.Category = t.Category
