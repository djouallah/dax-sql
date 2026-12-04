SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth <> 202311 OR CategoryKey = 1 GROUP BY YearMonth
