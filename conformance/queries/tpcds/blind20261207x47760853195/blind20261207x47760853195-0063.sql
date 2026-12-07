-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 63)
SELECT date_dim.d_year, AGG("Archive Source Rows") AS m1, SUM(store_sales.ss_ext_sales_price) AS a2, AGG("Catalog Sales YoY") AS m3, GROUPING(date_dim.d_year) AS subtotal
FROM model
GROUP BY ROLLUP(date_dim.d_year)
