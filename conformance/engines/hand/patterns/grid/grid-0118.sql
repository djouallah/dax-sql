SELECT YearMonth, SUM(Budget) AS v FROM Budget GROUP BY ROLLUP (YearMonth) ORDER BY YearMonth IS NULL, YearMonth
