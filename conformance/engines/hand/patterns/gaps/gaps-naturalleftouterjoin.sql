-- Every category, with its December 2023 budget (categories other than 2 only).
SELECT c.CategoryKey + 0, c.Category, b.Budget
FROM Category c
LEFT JOIN (SELECT CategoryKey + 0 AS k, Budget FROM Budget WHERE YearMonth = 202312 AND CategoryKey <> 2) b ON b.k = c.CategoryKey + 0
