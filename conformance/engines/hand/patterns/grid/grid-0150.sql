SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE YearMonth = 202405 OR NOT (YearMonth = 202310) GROUP BY YearMonth
