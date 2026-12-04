-- Sales with Qty >= 4 in 2024: the last visible order date's month, its last order date (all of
-- Sales[OrderDate]), and the quantity of the kept sales on it.
WITH f AS (SELECT s.* FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE s.Qty >= 4 AND d.Year = 2024),
e AS (SELECT max(CAST(s.OrderDate AS DATE)) AS d FROM Sales s
      WHERE date_trunc('month', s.OrderDate) = (SELECT date_trunc('month', max(OrderDate)) FROM f))
SELECT (SELECT sum(Qty) FROM f WHERE CAST(OrderDate AS DATE) = (SELECT d FROM e)),
       (SELECT sum(Qty) FROM f WHERE CAST(OrderDate AS DATE) = (SELECT d FROM e))
