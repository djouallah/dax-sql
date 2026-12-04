-- Category does not reach Customer: every category (blank row included) has the same joined-cities length; all tie.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
v AS (SELECT length(left(upper(string_agg(coalesce(City, ''), '|' ORDER BY City ASC NULLS FIRST)), 6)) AS m0 FROM cities),
r AS (SELECT k.Category, v.m0 FROM (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL) k, v)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 1
