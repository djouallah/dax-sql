-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 94)
SELECT Date.Quarter, Date.Year, Customer.Gender, MAX(Sales.Quantity) AS a1, AGG("Pareto 80 Customer Count") AS m2, AGG("Customers Repeat") AS m3
FROM model
GROUP BY ALL
HAVING m2 > 0
ORDER BY m3 DESC, Date.Quarter, Date.Year, Customer.Gender FETCH FIRST 4 ROWS WITH TIES
