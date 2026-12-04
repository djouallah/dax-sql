SELECT c.CategoryKey, b.CategoryKey AS many_side, SUM(b.Budget) AS v FROM Budget AS b JOIN Category AS c ON b.CategoryKey = c.CategoryKey GROUP BY c.CategoryKey, b.CategoryKey
