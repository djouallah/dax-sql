SELECT s.Promo, d.Weekend, COUNT(*)
FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
GROUP BY s.Promo, d.Weekend
ORDER BY s.Promo NULLS FIRST, d.Weekend NULLS FIRST
