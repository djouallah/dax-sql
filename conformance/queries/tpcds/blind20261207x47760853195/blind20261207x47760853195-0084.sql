-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 84)
SELECT promotion.p_promo_name, item.i_category, MAX(catalog_sales.cs_quantity) AS a1
FROM model
GROUP BY ALL
