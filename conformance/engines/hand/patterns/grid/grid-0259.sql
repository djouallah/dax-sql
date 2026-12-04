SELECT c.CategoryKey, SUM(b.Budget) AS v FROM Budget AS b JOIN Category AS c ON b.CategoryKey = c.CategoryKey WHERE COALESCE(b.YearMonth, 0) <> 202404 GROUP BY c.CategoryKey
