SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE CategoryKey <> 2 OR YearMonth = 202403 GROUP BY CategoryKey
