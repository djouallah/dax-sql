-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 55)
SELECT Store.Store, Target.Brand, Customer.Segment, AGG("Quantity Or Zero") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Store.Store, Target.Brand, Customer.Segment
