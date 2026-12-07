-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 82)
SELECT StoreProfile.Format, Customer.Segment, AGG("Shipped Amount") AS m1, AGG("Sales vs Target") AS m2, AGG("Target Amount") AS m3
FROM model
WHERE Region.Region = 'Antarctica' AND StoreProfile.Format IS NULL
GROUP BY ROLLUP(StoreProfile.Format, Customer.Segment)
