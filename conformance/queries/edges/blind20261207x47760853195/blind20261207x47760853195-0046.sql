-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 46)
SELECT Store.Store, AGG("Unshipped Lines") AS m1, AGG("Total Weight") AS m2
FROM model
WHERE Customer.Segment IS NULL
GROUP BY ALL
HAVING m1 > 0
