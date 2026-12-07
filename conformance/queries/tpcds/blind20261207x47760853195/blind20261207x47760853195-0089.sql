-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 89)
SELECT date_dim.d_qoy, item.i_class, customer_address.ca_state, AGG("Store Revenue YoY") AS m1, AGG("Catalog Revenue") AS m2
FROM model
WHERE item.i_category = 'Men' AND catalog_page.cp_type NOT IN ('monthly')
GROUP BY date_dim.d_qoy, ROLLUP(item.i_class, customer_address.ca_state)
HAVING m1 <> 0
