SELECT YearMonth, SUM(Budget) AS v FROM Budget GROUP BY YearMonth ORDER BY v DESC, YearMonth
