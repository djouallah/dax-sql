-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 15)
SELECT AGG("Store Distinct Customers") AS m1, AGG("Store Net Profit") AS m2
FROM model
WHERE promotion.p_promo_name IS NULL
