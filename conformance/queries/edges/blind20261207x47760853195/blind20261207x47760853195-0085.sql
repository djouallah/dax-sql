-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 85)
SELECT Country.Country, StoreProfile.Manager, Customer.Segment, AGG("Customers No Blank") AS m1, MAX(StoreVisit.Visitors) AS a2, AGG("Target Amount") AS m3, GROUPING(Customer.Segment) AS subtotal
FROM model
WHERE Customer.City IN ('Ōsaka', 'Austin', 'München')
GROUP BY ROLLUP(Country.Country, StoreProfile.Manager, Customer.Segment)
