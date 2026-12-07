-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 3)
SELECT date_dim.d_year, date_dim.d_qoy, item.i_brand, AGG("Archive Source Rows") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, date_dim.d_year, date_dim.d_qoy, item.i_brand FETCH FIRST 5 ROWS WITH TIES
