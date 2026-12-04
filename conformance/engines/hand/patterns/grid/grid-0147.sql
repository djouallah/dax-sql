SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth IS NOT NULL GROUP BY YearMonth
