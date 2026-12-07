-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 36)
SELECT item.i_color, AGG("Catalog Sales Same Period LY") AS m1
FROM model
WHERE item.i_brand = 'edupack #9' AND (date_dim.d_year = 2025 OR (store.s_state = 'GA' OR item.i_brand IN ('amalgcorp #9', 'edupack #9', 'exportcorp #7')))
GROUP BY ALL
HAVING m1 > 0
