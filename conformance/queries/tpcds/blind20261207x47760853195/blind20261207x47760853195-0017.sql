-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 17)
SELECT AGG("Catalog Sales YoY") AS m1, AGG("Catalog Net Profit") AS m2
FROM model
WHERE date_dim.d_qoy >= 4 AND customer_address.ca_state NOT IN ('GA')
