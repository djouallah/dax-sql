-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 66)
SELECT AGG("Archive Source Rows") AS m1
FROM model
WHERE date_dim.d_year = 2024 AND ship_mode.sm_type IS NULL
