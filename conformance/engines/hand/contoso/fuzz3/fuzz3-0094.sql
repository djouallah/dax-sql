-- Each customer (blank row too): length of all quarters (blank row too) joined by ',', no transition.
WITH cu AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
l AS (SELECT sum(length(coalesce(CAST(Quarter AS VARCHAR), ''))) + count(*) - 1 AS n FROM q)
SELECT Customer, n FROM cu, l
