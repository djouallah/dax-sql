-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 91)
SELECT item.i_category, date_dim.d_year, MAX(store_sales.ss_ext_sales_price) AS a1, AGG("Store Net Profit") AS m2, AGG("Store Revenue") AS m3
FROM model
WHERE item.i_color = 'plum'
GROUP BY ALL
