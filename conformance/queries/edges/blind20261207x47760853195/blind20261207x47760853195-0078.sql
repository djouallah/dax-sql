-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 78)
-- roles: Retail
SELECT Customer.City, StoreProfile.Format, Country.Country, AGG("Customers No Blank") AS m1
FROM model
GROUP BY ALL
HAVING m1 <> 0
