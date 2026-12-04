SELECT CategoryKey, YearMonth, SUM(Budget) AS v FROM Budget GROUP BY CategoryKey, YearMonth
