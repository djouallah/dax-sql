-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 100)
SELECT store.s_city, item.i_class, COUNT(DISTINCT catalog_sales.cs_ext_sales_price) AS a1
FROM model
WHERE (customer_demographics.cd_education_status = '2 yr Degree' OR store.s_city = 'Oak Grove')
GROUP BY ALL
ORDER BY a1 DESC, store.s_city, item.i_class
