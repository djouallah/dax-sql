SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth <> 202307 OR Budget < 19363 GROUP BY YearMonth
