-- Per (year, price) of the sales, within quarter 2: more than 10 customers -> Returned; the largest
-- return under 100 (blank counts as 0) -> Target Total; else Share of Category. SUMMARIZE's group
-- filters by its Sales rows, so Customer holds the group's customers, which filter CityTarget (m:m).
WITH x AS (SELECT d.Year, d.Quarter, p.Price, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate),
rt AS (SELECT d.Year, d.Quarter, p.Price, r.ReturnQty FROM Returns r JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = r."Date"),
g AS (SELECT DISTINCT Year, Price FROM x)
SELECT g.Year, g.Price,
  CASE WHEN (SELECT count(*) FROM Customer c WHERE c.CustomerKey IN
         (SELECT s.CustomerKey FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = g.Year AND p.Price = g.Price)) > 10
         THEN (SELECT sum(ReturnQty) FROM rt WHERE rt.Year = g.Year AND rt.Price = g.Price AND rt.Quarter = 2)
       WHEN coalesce((SELECT max(ReturnQty) FROM rt WHERE rt.Year = g.Year AND rt.Price = g.Price AND rt.Quarter = 2), 0) < 100
         THEN (SELECT sum(t.Target) FROM CityTarget t WHERE t.City IN
                (SELECT c.City FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey)
                 JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = g.Year AND p.Price = g.Price))
       ELSE (SELECT sum(Amount) FROM x WHERE x.Year = g.Year AND x.Price = g.Price AND x.Quarter = 2)::DOUBLE
            / nullif((SELECT sum(Amount) FROM x WHERE x.Year = g.Year AND x.Quarter = 2), 0) END
FROM g
