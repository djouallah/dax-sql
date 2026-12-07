-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 77)
SELECT Date.Year, Date.Quarter, AGG(Customers) AS m1, AGG("Line Value") AS m2, AGG("Sales PY") AS m3
FROM model
WHERE (Customer.Customer = 'Alice' OR Date.Quarter >= 4) AND Date.Month = 3
GROUP BY Date.Year, ROLLUP(Date.Quarter)
