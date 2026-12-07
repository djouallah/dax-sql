-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 22)
SELECT Country.Country, AGG("Sales PY") AS m1, AGG(Margin) AS m2, AGG("Share In Scope") AS m3
FROM model
GROUP BY ALL
