-- Each customer (the blank one too; Customer does not filter Returns): the smallest return of the last year to its last date; ties kept.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
l AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT c.Customer, (SELECT min(x.ReturnQty) FROM Returns x WHERE x."Date" BETWEEN date_trunc('year', l.last) AND l.last) AS m0 FROM c, l)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
