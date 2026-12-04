SELECT c.CategoryKey, SUM(b.Budget) AS v FROM Budget AS b JOIN Category AS c ON b.CategoryKey = c.CategoryKey WHERE c.CategoryKey <> 3 GROUP BY c.CategoryKey
