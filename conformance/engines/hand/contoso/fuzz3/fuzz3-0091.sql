-- Under NOT Price IN {1000, 800}: per city x year (blank rows too, the measure never blank) the
-- quantity over Share of Category (whose ALLEXCEPT(Product, ...) drops the price filter), or 0.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
yr AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
x AS (SELECT c.City, d.Year, s.Qty, s.Amount, NOT coalesce(p.Price IN (1000, 800), false) AS keep
      FROM Sales s JOIN Customer c USING (CustomerKey) JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate),
r AS (SELECT ci.City, yr.Year,
  (SELECT sum(Qty) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND x.Year IS NOT DISTINCT FROM yr.Year AND keep) AS q,
  (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND x.Year IS NOT DISTINCT FROM yr.Year AND keep) AS n,
  (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND x.Year IS NOT DISTINCT FROM yr.Year) AS d
  FROM ci, yr)
SELECT City, Year, coalesce(q / nullif(n::DOUBLE / nullif(d, 0), 0), 0) FROM r
