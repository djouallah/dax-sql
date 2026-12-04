SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE NOT (Budget = 4818) GROUP BY YearMonth
