-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 21)
-- roles: Europe
SELECT Target.Brand, AGG("Sales PY") AS m1, AGG(Lines) AS m2, AGG("Sales vs Target") AS m3
FROM model
WHERE Region.Region <> 'Asia Pacific' AND Customer.City IS NULL
GROUP BY ALL
