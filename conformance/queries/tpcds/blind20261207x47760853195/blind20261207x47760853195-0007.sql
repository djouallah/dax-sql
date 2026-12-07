-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 7)
SELECT AGG("Archive Source Rows") AS m1, AGG("Store Profit % by Item Category") AS m2, AGG("Store Revenue YoY") AS m3
FROM model
WHERE item.i_color NOT IN ('blue') AND date_dim.d_qoy <> 4
