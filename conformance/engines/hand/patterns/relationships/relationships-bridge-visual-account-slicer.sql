-- Three accounts slice Sales through the bridge (Account -> bridge -> Customer both ways): by
-- category and the grand total, sales and customers of their holders.
WITH f AS (
  SELECT c.Category, s.CustomerKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE s.CustomerKey IN (
    SELECT ac.CustomerKey FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey
    WHERE a.Account IN ('Account 01', 'Account 02', 'Account 03')))
SELECT * FROM (
  SELECT Category, false AS t, SUM(amt), COUNT(DISTINCT CustomerKey) FROM f GROUP BY Category
  UNION ALL
  SELECT NULL, true, SUM(amt), NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM f HAVING COUNT(*) > 0)
ORDER BY t DESC, Category
