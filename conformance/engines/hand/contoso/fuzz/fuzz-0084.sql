-- One row: the average amount rounded; last year's sales (2024's dates moved to 2023); all returns per
-- category (with its blank row; no context transition), averaged.
SELECT round(avg(Amount), 1) AS m0,
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = (SELECT max("Year") FROM "Date") - 1),
  (SELECT avg(t) FROM (SELECT Category FROM Category UNION ALL SELECT NULL) c, (SELECT sum(ReturnQty) AS t FROM Returns))
FROM Sales
