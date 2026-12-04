SELECT c.Category, SUM(b.Budget) AS v FROM Budget AS b LEFT JOIN Category AS c ON b.CategoryKey = c.CategoryKey GROUP BY c.Category
