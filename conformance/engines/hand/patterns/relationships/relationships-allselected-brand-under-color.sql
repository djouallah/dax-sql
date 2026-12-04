-- Brands with a yellow product (auto-exist on Product); each brand's yellow 2023 sales against
-- all yellow 2023 sales (ALLSELECTED and ALL of Brand keep the color and year filters). Brands
-- Selected counts the values of the Brand column alone: every brand and the blank row (Direct Lake).
WITH brands AS (SELECT DISTINCT Brand FROM Product WHERE Color = 'Yellow'),
     s AS (
  SELECT p.Brand, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE p.Color = 'Yellow' AND d."Year" = 2023
  GROUP BY p.Brand),
     tot AS (SELECT SUM(amt) AS t FROM s)
SELECT b.Brand, s.amt, tot.t, s.amt / NULLIF(tot.t, 0), (SELECT COUNT(DISTINCT Brand) + 1 FROM Product), tot.t
FROM brands b LEFT JOIN s ON s.Brand = b.Brand CROSS JOIN tot
ORDER BY b.Brand
