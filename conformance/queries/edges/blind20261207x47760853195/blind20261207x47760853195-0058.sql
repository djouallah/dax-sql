-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 58)
SELECT Date.Quarter, Region.Region, Date.Year, COUNT(DISTINCT Sales.Quantity) AS a1, AGG("Shipped Amount") AS m2
FROM model
GROUP BY ALL
