SELECT c.Category, SUM(b.Budget) AS v FROM Budget AS b LEFT JOIN Category AS c ON b.CategoryKey = c.CategoryKey WHERE COALESCE(b.Budget, 0) <> 80554 GROUP BY c.Category
