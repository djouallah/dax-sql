-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 49)
SELECT SUM(Sales."Net Price") AS a1, AGG("Orders in Transit Relationship") AS m2
FROM model
