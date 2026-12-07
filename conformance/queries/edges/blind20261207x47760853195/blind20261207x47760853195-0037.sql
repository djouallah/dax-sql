-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 37)
SELECT Country.Country, Customer.City, Date."Month Name", AGG("Unshipped Lines") AS m1
FROM model
WHERE Region.Region = 'Europe'
GROUP BY ALL
