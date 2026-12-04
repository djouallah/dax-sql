-- Per city (with the blank row): the products' count (neither Date nor Customer
-- reaches Product).
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL)
SELECT c.City, (SELECT count(*) FROM Product) AS m0 FROM c
