-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 41)
SELECT Date.Year, AGG("All Sales") AS m1
FROM model
WHERE CityTarget.City = 'London'
GROUP BY ALL
ORDER BY m1 DESC, Date.Year
