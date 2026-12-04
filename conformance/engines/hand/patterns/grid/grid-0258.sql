SELECT c.CategoryKey, SUM(b.Budget) AS v FROM Budget AS b JOIN Category AS c ON b.CategoryKey = c.CategoryKey WHERE c.Category = 'Bikes' GROUP BY c.CategoryKey
