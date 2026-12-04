-- By category: the months it has a budget for, and the days of those months.
WITH m AS (
  SELECT DISTINCT c.Category, b.YearMonth FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey),
     dim AS (SELECT YearMonth, COUNT(*) AS n FROM "Date" GROUP BY YearMonth)
SELECT m.Category, COUNT(*), SUM(dim.n)
FROM m JOIN dim ON dim.YearMonth = m.YearMonth GROUP BY m.Category
