SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE Budget IS NOT NULL AND CategoryKey >= 1 GROUP BY CategoryKey
