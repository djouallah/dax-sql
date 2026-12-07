-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 34)
SELECT AGG("Catalog Net Profit") AS m1, AGG("Store Net Profit") AS m2, AGG("Store Revenue YoY") AS m3
FROM model
WHERE (item.i_color = 'coral' OR date_dim.d_year <> 2024) AND item.i_class = 'pants'
