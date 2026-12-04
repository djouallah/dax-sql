-- sales joined to Date by ship date (LEFT join: an unmatched sale's Date columns are blank), the measure per group of matching sales
SELECT d."Quarter", s.Promo, COUNT(*) AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Ship Date" = d."Date"

GROUP BY d."Quarter", s.Promo
