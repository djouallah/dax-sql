-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 39)
SELECT Customer.City, Date."Month Name", Target.Brand, AGG("Margin %") AS m1, AGG("Sales PY") AS m2, AGG(Lines) AS m3
FROM model
WHERE Date.Quarter = 'Q1' AND Product.Product <> 'Dust Mote'
GROUP BY Customer.City, Date."Month Name", ROLLUP(Target.Brand)
