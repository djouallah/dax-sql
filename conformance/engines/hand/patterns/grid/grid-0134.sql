SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE CategoryKey >= 3 GROUP BY CategoryKey
