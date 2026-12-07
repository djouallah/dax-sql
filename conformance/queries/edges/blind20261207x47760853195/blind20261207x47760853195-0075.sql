-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 75)
-- roles: Europe
SELECT MIN(StoreVisit.Visitors) AS a1, COUNT(DISTINCT Sales.Discount) AS a2
FROM model
WHERE Region.Region = 'Americas'
