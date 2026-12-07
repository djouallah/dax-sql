-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 24)
SELECT item.i_category, catalog_page.cp_type, item.i_color, AGG("Catalog Sales Quantity") AS m1, AGG("Store Revenue YTD") AS m2, GROUPING(item.i_color) AS subtotal
FROM model
WHERE customer_demographics.cd_education_status NOT IN ('Primary') AND customer_demographics.cd_education_status IS NULL
GROUP BY item.i_category, ROLLUP(catalog_page.cp_type, item.i_color)
HAVING m2 <> 0
