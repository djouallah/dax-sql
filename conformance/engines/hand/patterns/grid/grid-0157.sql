SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE CategoryKey IN (1, 1) GROUP BY YearMonth
