-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 6)
SELECT item.i_brand, AGG("Catalog Sales YoY") AS m1
FROM model
WHERE store.s_state = 'GA' AND store.s_city = 'Midway'
GROUP BY ALL
HAVING m1 <> 0
