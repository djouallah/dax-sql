SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE CategoryKey = 3 OR Budget < 6453 GROUP BY CategoryKey
