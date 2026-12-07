-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 67)
SELECT Product.Color, Customer.City, Date.Year, AGG("Sales PY") AS m1, AGG("Target Amount") AS m2
FROM model
WHERE Country.Country IS NULL AND Date.Year NOT IN (2024)
GROUP BY ALL
HAVING m1 <> 0
