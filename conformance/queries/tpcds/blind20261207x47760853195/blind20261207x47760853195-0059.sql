-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 59)
SELECT customer_demographics.cd_education_status, promotion.p_promo_name, AGG("Catalog Sales YoY") AS m1, AVG(catalog_sales.cs_quantity) AS a2
FROM model
WHERE item.i_class = 'dresses'
GROUP BY ALL
