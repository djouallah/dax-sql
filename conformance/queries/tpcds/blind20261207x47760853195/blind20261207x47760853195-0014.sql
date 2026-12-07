-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 14)
SELECT store.s_state, AGG("Catalog Revenue") AS m1, AGG("Catalog Sales YoY") AS m2, AVG(catalog_sales.cs_ext_sales_price) AS a3
FROM model
GROUP BY ALL
