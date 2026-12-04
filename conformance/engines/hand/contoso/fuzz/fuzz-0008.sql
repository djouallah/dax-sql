-- Each category (the blank row's included) with its sales.
WITH c AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL)
SELECT c.Category,
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
        JOIN Category k ON k.CategoryKey = p.CategoryKey WHERE k.Category = c.Category)
FROM c
