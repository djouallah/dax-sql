-- Big In Year: customers whose sales in the year pass 10000; Big Lifetime: customers whose sales
-- over all dates pass 36000, their sales in the year.
WITH s AS (SELECT d.Year AS y, sa.CustomerKey AS ck, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"),
cy AS (SELECT y, ck, sum(amt) AS a FROM s GROUP BY y, ck),
life AS (SELECT ck FROM s GROUP BY ck HAVING sum(amt) > 36000)
SELECT y, sum(a), sum(a) FILTER (WHERE a > 10000), sum(a) FILTER (WHERE ck IN (SELECT ck FROM life))
FROM cy GROUP BY y ORDER BY y
