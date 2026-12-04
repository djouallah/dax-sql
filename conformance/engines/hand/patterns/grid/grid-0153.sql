SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE CategoryKey <> 4 GROUP BY YearMonth
