-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 50)
SELECT Region.Region, Product.Color, Date.Quarter, AGG("Sales PY") AS m1
FROM model
WHERE StoreProfile.Format IS NULL AND Target.Brand IS NULL
GROUP BY ALL
ORDER BY m1 DESC, Region.Region, Product.Color, Date.Quarter FETCH FIRST 2 ROWS WITH TIES
