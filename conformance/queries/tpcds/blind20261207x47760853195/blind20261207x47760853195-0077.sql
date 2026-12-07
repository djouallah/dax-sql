-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 77)
SELECT item.i_class, date_dim.d_qoy, MIN(catalog_sales.cs_ext_sales_price) AS a1, AGG("Store Revenue YoY") AS m2, AGG("Catalog Sales YoY") AS m3
FROM model
GROUP BY ALL
