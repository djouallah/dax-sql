-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 32)
SELECT Product.Color, Customer.Segment, Date.Year, AGG("Margin %") AS m1
FROM model
WHERE Product.Brand <> 'Contoso' AND Country.Country <> 'Netherlands'
GROUP BY ALL
