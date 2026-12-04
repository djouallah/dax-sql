-- Under the France role Customer holds French customers only; ALL and REMOVEFILTERS keep that.
WITH c AS (SELECT * FROM Customer WHERE Country = 'France'),
s AS (SELECT c.Country, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN c ON c.CustomerKey = sa.CustomerKey)
SELECT Country, sum(amt), (SELECT sum(amt) FROM s), (SELECT sum(amt) FROM s), (SELECT count(*) FROM c)
FROM s GROUP BY Country
