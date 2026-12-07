-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 50)
SELECT item.i_color, item.i_brand, AGG("Store Revenue") AS m1
FROM model
WHERE (date_dim.d_year = 2026 OR store.s_state NOT IN ('GA')) AND item.i_category = 'Music'
GROUP BY ALL
