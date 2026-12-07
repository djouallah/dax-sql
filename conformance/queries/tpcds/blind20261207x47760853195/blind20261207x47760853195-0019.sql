-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 19)
SELECT AGG("Store Distinct Customers") AS m1, AGG("Catalog Sales Same Period LY") AS m2, AGG("Store Revenue Same Period LY") AS m3
FROM model
WHERE store.s_city = 'Midway'
