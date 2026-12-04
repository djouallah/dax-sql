-- Sales by ship date per category (Date not filtered: all of the category's sales); the smallest, ties kept.
WITH r AS (SELECT c.Category, sum(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Category c ON c.CategoryKey = p.CategoryKey GROUP BY c.Category)
SELECT * FROM r WHERE m0 = (SELECT min(m0) FROM r)
