SELECT CategoryKey, SUM(Budget) AS v FROM Budget WHERE YearMonth >= 202301 AND YearMonth <= 202305 AND CategoryKey < 1 GROUP BY CategoryKey
