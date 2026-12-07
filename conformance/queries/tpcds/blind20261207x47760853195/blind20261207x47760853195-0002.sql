-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 2)
SELECT item.i_brand, AGG("Store Revenue YTD") AS m1, AGG("Catalog Revenue") AS m2, MAX(catalog_sales.cs_quantity) AS a3
FROM model
WHERE customer_address.ca_state = 'CA' AND item.i_class = 'classical'
GROUP BY ALL
