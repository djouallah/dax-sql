-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 81)
SELECT date_dim.d_qoy, catalog_page.cp_type, AGG("Store Distinct Customers") AS m1, AGG("Store Revenue YoY") AS m2
FROM model
GROUP BY ALL
HAVING m2 <> 0
