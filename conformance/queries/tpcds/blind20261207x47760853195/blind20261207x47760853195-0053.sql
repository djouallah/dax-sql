-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 53)
SELECT date_dim.d_year, store.s_state, AGG("Catalog Net Profit") AS m1, AGG("Store Distinct Customers") AS m2
FROM model
GROUP BY ALL
