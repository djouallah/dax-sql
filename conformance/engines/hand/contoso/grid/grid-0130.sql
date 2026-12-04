SELECT c.CategoryKey, count(*) FROM Product p JOIN Category c ON p.CategoryKey = c.CategoryKey WHERE c.CategoryKey BETWEEN 1 AND 2 GROUP BY c.CategoryKey
