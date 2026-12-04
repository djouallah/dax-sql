-- Categories by their absolute quantity, the lowest two.
WITH r AS (SELECT k.Category, abs(sum(s.Qty)) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Category k ON k.CategoryKey = p.CategoryKey GROUP BY k.Category)
SELECT Category, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
