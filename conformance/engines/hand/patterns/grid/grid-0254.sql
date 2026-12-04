SELECT c.Category, SUM(b.Budget) AS v FROM Budget AS b JOIN Category AS c ON b.CategoryKey = c.CategoryKey WHERE c.Category <> 'Clothing' GROUP BY c.Category
