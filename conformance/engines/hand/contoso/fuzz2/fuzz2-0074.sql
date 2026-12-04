-- Customer by product name (each with its blank row): the name's prices (the blank row's for the
-- blank name) where all sales pass 100, and the name's products.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
pb AS (SELECT Name, Price FROM Product UNION ALL SELECT NULL, NULL),
t AS (SELECT sum(Amount) AS v FROM Sales),
r AS (SELECT c.Customer, n.Name,
        (SELECT nullif(count(DISTINCT coalesce(CAST(pb.Price AS VARCHAR), '<blank>')), 0) FROM pb, t
          WHERE pb.Name IS NOT DISTINCT FROM n.Name AND t.v > 100) AS m0,
        (SELECT nullif(count(*), 0) FROM Product p WHERE p.Name = n.Name) AS m1
      FROM c, n)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
