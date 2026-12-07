-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 29)
SELECT item.i_brand, AGG("Store Profit % by Item Category") AS m1
FROM model
GROUP BY ALL
