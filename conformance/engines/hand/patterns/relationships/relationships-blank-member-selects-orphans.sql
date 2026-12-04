-- By category and country: the blank product and blank customer members select only the sales whose
-- key the dimension lacks (a filter on the blank row of Product or Customer).
WITH f AS (
  SELECT c.Category, cu.Country, s.Quantity * s."Net Price" AS amt,
         p.ProductKey IS NULL AS no_product, cu.CustomerKey IS NULL AS no_customer
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey)
SELECT Category, Country, COUNT(*), SUM(amt),
       SUM(amt) FILTER (WHERE no_product), SUM(amt) FILTER (WHERE no_customer)
FROM f GROUP BY Category, Country
