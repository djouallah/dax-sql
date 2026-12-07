-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 13)
SELECT AGG("Catalog Sales YoY") AS m1
FROM model
WHERE (item.i_color = 'almond' OR (date_dim.d_qoy = 1 OR item.i_category IS NULL))
