-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 68)
SELECT Employee.Title, Subcategory.Subcategory, Date."Fiscal Year", AGG("Visual Share of Selected") AS m1, MAX(Sales.Quantity) AS a2
FROM model
WHERE Date.Quarter <> 3
GROUP BY ALL
HAVING a2 <> 0
