-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 83)
SELECT item.i_brand, AGG("Archive Files") AS m1, AGG("Catalog Sales Same Period LY") AS m2, AGG("Store Distinct Customers") AS m3
FROM model
GROUP BY ALL
