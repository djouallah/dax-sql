SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE Budget >= 16461 AND YearMonth IS NOT NULL GROUP BY YearMonth
