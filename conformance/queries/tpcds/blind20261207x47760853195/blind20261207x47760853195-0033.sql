-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 33)
SELECT item.i_brand, catalog_page.cp_type, AGG("Catalog Sales Quantity") AS m1, AGG("Store Revenue YTD") AS m2, AGG("Store Revenue") AS m3
FROM model
WHERE customer_address.ca_state NOT IN ('GA')
GROUP BY ALL
ORDER BY m2 DESC, item.i_brand, catalog_page.cp_type
