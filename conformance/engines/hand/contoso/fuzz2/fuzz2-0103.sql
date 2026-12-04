-- Per city and year: the city's target over its orders; the largest quantity over the previous year's
-- sales; the larger of the quantity and the average sale (a decimal: 4 places).
WITH ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
sf AS (SELECT s.*, c.City, d.Year FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate),
v AS (
  SELECT ci.City, y.Year,
         (SELECT sum(Target) FROM CityTarget t WHERE t.City = ci.City) AS tt,
         (SELECT nullif(count(*), 0) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year) AS orders,
         (SELECT max(Qty) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year) AS maxq,
         (SELECT sum(Amount) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year - 1) AS py,
         (SELECT sum(Qty) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year) AS qty,
         (SELECT round(avg(Amount), 4) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year) AS avgamt
  FROM ci, y),
r AS (SELECT City, Year, tt / orders AS m0, maxq / nullif(py, 0) AS m1, greatest(qty, avgamt) AS m2 FROM v)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
