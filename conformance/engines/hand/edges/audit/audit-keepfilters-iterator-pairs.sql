-- Keep: each month keeps the (month, year) pairs. Plain: the month filter replaces the month of the
-- pairs, leaving their years: each month of the pairs in each year of the pairs.
WITH pairs(m, y) AS (VALUES (1, 2023), (2, 2024)),
f AS (SELECT s.Quantity, d.Month, d.Year FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date")
SELECT (SELECT sum(Quantity) FROM f JOIN pairs p ON f.Month = p.m AND f.Year = p.y),
       (SELECT sum(Quantity) FROM f WHERE f.Month IN (SELECT m FROM pairs) AND f.Year IN (SELECT y FROM pairs))
