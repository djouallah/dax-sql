-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 70)
SELECT Region.Region, StoreProfile.Manager, Target.Brand, AGG(Margin) AS m1, AGG("Customers No Blank") AS m2
FROM model
WHERE Customer.City = 'Austin' AND Product.Color = 'Silver'
GROUP BY ALL
