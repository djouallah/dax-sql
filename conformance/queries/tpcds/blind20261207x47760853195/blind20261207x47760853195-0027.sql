-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 27)
SELECT item.i_class, date_dim.d_qoy, MAX(catalog_sales.cs_ext_sales_price) AS a1, GROUPING(date_dim.d_qoy) AS subtotal
FROM model
GROUP BY ROLLUP(item.i_class, date_dim.d_qoy)
HAVING a1 >= 0
