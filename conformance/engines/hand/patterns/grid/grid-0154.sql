SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth = 202301 AND YearMonth IS NOT NULL GROUP BY YearMonth
