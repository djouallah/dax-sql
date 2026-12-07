-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 65)
SELECT Date.Quarter, AGG("Target Amount") AS m1
FROM model
WHERE (Country.Country = 'France' OR Country.Country IN ('United States', 'Côte d''Ivoire', 'France')) AND Customer.Segment = 'Wholesale'
GROUP BY ALL
