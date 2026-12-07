-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 26)
SELECT AGG("Archive Files") AS m1, AGG("Store Distinct Customers") AS m2, AGG("Catalog Sales Quantity") AS m3
FROM model
WHERE catalog_page.cp_type IS NULL AND item.i_brand NOT IN ('scholarcorp #4')
