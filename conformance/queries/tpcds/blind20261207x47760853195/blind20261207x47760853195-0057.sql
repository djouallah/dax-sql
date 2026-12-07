-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 57)
SELECT item.i_brand, item.i_class, AVG(catalog_sales.cs_quantity) AS a1, AGG("Store Revenue YoY") AS m2, AGG("Archive Files") AS m3
FROM model
GROUP BY ALL
ORDER BY m3 DESC, item.i_brand, item.i_class
