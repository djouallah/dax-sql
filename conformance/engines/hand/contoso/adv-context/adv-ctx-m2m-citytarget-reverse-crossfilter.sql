-- Per CityTarget city (many-to-many: no blank row): its target; plain sales are not filtered by it;
-- both ways, the city reaches its customers and their sales.
WITH k AS (SELECT DISTINCT City FROM CityTarget),
m AS (
  SELECT k.City,
    (SELECT SUM(Target) FROM CityTarget t WHERE t.City = k.City) AS tgt,
    (SELECT SUM(Amount) FROM Sales) AS plain,
    (SELECT SUM(s.Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City = k.City) AS both_,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer c WHERE c.City = k.City) AS n
  FROM k)
SELECT * FROM m WHERE COALESCE(tgt, plain, both_, n) IS NOT NULL ORDER BY City
