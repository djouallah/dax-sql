SELECT YearMonth, SUM(Budget) AS v FROM Budget GROUP BY YearMonth HAVING SUM(Budget) IS NOT NULL
