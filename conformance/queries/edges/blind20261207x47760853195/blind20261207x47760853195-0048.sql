-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 48)
SELECT StoreProfile.Format, Country.Country, AGG("Unshipped Lines") AS m1, AGG("Shipped Amount") AS m2
FROM model
WHERE StoreProfile.Manager IN ('Théo Martin')
GROUP BY ALL
