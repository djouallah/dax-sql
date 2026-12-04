SELECT c.Category, b.CategoryKey, SUM(b.Budget) AS v FROM Budget AS b LEFT JOIN Category AS c ON b.CategoryKey = c.CategoryKey GROUP BY c.Category, b.CategoryKey
