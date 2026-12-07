-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 67)
SELECT AGG("Catalog Sales Quantity") AS m1, AGG("Store Revenue YTD") AS m2, AGG("Store Revenue YoY") AS m3
FROM model
WHERE customer_address.ca_state IN ('AR', 'TX', 'CA')
