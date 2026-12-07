-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 70)
SELECT item.i_color, customer_demographics.cd_education_status, customer_demographics.cd_marital_status, AGG("Archive Files") AS m1, AGG("Store Profit % by Item Category") AS m2, AGG("Catalog Revenue") AS m3
FROM model
GROUP BY ALL
