-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 60)
SELECT Customer.Segment, Country.Country, Date."Month Name", AGG("Total Weight") AS m1, AGG("Sales Amount") AS m2, AGG("Total Quantity") AS m3
FROM model
GROUP BY Customer.Segment, ROLLUP(Country.Country, Date."Month Name")
