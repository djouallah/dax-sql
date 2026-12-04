SELECT CategoryKey, SUM(Budget) AS v FROM Budget GROUP BY ROLLUP (CategoryKey) ORDER BY CategoryKey IS NULL, CategoryKey
