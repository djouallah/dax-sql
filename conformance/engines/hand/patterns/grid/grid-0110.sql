SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth <> 202408 AND YearMonth >= 202408 GROUP BY YearMonth
