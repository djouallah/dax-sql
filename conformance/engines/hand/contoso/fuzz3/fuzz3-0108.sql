WITH v AS (SELECT
  (SELECT count(*) FROM Product p WHERE (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0) AS sold,
  (SELECT sum(ReturnQty) FROM Returns)::DOUBLE / nullif((SELECT sum(Qty) FROM Sales), 0) AS rate,
  (SELECT nullif(count(*), 0) FROM Product) AS pc)
SELECT CASE WHEN sold > 1 THEN rate ELSE pc END,
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Year = -1),
  rate
FROM v
