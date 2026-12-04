-- City > customer with subtotals: the target of the cities in the group (CityTarget seen through
-- Customer's cities), sales, customer count.
WITH cc AS (SELECT City, Customer FROM Customer UNION ALL SELECT NULL, NULL),
tgt AS (SELECT City, sum(Target) AS t FROM CityTarget GROUP BY City),
sc AS (SELECT CustomerKey, sum(Amount) AS v FROM Sales GROUP BY ALL),
g AS (SELECT cc.City, cc.Customer, false AS ct, false AS lt,
        (SELECT t FROM tgt WHERE tgt.City = cc.City) AS target,
        (SELECT sum(v) FROM sc JOIN Customer c USING (CustomerKey) WHERE c.Customer = cc.Customer AND c.City = cc.City) AS sales,
        (SELECT nullif(count(*), 0) FROM Customer c WHERE c.Customer = cc.Customer AND c.City = cc.City) AS n
      FROM cc
      UNION ALL
      SELECT ci.City, NULL, false, true,
        (SELECT t FROM tgt WHERE tgt.City = ci.City),
        (SELECT sum(v) FROM sc JOIN Customer c USING (CustomerKey) WHERE c.City = ci.City),
        (SELECT nullif(count(*), 0) FROM Customer c WHERE c.City = ci.City)
      FROM (SELECT DISTINCT City FROM cc) ci
      UNION ALL
      SELECT NULL, NULL, true, true, (SELECT sum(Target) FROM CityTarget), (SELECT sum(Amount) FROM Sales), (SELECT count(*) FROM Customer))
SELECT City, Customer, ct, lt, target, sales, n FROM g WHERE target IS NOT NULL OR sales IS NOT NULL OR n IS NOT NULL
ORDER BY ct, City NULLS FIRST, lt, Customer NULLS FIRST
