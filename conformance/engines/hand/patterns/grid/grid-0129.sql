SELECT CategoryKey, SUM(Budget) AS v FROM Budget GROUP BY CategoryKey HAVING SUM(Budget) IS NOT NULL
