-- two filters on StoreKey intersect: no row is both PAR-01 and NYC-01
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
WHERE lower(t.StoreKey) = lower('PAR-01') AND lower(t.StoreKey) = lower('NYC-01')
GROUP BY t."Date"
