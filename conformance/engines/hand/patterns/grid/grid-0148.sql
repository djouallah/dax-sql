SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth <> 202407 GROUP BY YearMonth
