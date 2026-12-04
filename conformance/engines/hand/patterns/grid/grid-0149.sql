SELECT YearMonth, SUM(Budget) AS v FROM Budget WHERE CategoryKey >= 1 AND CategoryKey <= 3 AND YearMonth >= 202409 GROUP BY YearMonth
