-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 72)
SELECT item.i_brand, AGG("Archive Files") AS m1, AGG("Catalog Revenue") AS m2, AGG("Store Revenue YoY") AS m3
FROM model
WHERE customer_address.ca_state = 'GA'
GROUP BY ALL
ORDER BY m1 DESC, item.i_brand
