SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE CategoryKey <> 1 GROUP BY YearMonth
