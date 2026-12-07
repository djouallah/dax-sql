-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 6)
SELECT Store.Store, Date.Year, MIN(Target.Target) AS a1, GROUPING(Store.Store) AS subtotal
FROM model
WHERE Date.Year NOT IN (2024)
GROUP BY ROLLUP(Store.Store, Date.Year)
HAVING a1 > 0
ORDER BY a1 DESC, Store.Store, Date.Year
