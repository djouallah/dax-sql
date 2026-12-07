-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 93)
SELECT item.i_brand, item.i_class, AGG("Catalog Net Profit") AS m1, AVG(store_sales.ss_quantity) AS a2, AGG("Catalog Revenue") AS m3
FROM model
WHERE date_dim.d_qoy NOT IN (2)
GROUP BY ROLLUP(item.i_brand, item.i_class)
