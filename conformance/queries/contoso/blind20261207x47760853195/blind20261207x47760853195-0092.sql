-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 92)
SELECT Category.Category, Date.Year, AGG("Sales PY") AS m1
FROM model
WHERE CityTarget.City NOT IN ('London')
GROUP BY ALL
