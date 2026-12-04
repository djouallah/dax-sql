-- Category > Product with subtotals; the share is the amount over its category's (the whole at the grand total).
WITH f AS (SELECT c.Category, p.Name, s.Amount
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey),
     g AS (SELECT Category, Name, grouping(Category) = 1 AS gt, grouping(Name) = 1 AS dm1, sum(Amount) AS sa
           FROM f GROUP BY ROLLUP (Category, Name))
SELECT Category, Name, gt, dm1, sa,
       sa / (SELECT sum(Amount) FROM f WHERE g.gt OR f.Category = g.Category)
FROM g
ORDER BY gt DESC, Category, dm1 DESC, Name
