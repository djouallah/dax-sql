SELECT CategoryKey, SUM(Budget) AS v FROM Budget GROUP BY CategoryKey ORDER BY v DESC NULLS LAST, CategoryKey
