SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE YearMonth >= 202301 AND YearMonth <= 202402 GROUP BY CategoryKey
