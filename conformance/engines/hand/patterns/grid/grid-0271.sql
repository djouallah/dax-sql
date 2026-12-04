SELECT d."Day Name", b.YearMonth, (SELECT SUM(x.Budget) FROM Budget x WHERE x.YearMonth = b.YearMonth) AS v
FROM (SELECT DISTINCT YearMonth FROM Budget) b JOIN (SELECT DISTINCT YearMonth, "Day Name" FROM "Date") d ON d.YearMonth = b.YearMonth
