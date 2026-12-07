-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 21)
SELECT Category.Category, Date.Quarter, Date.Year, AGG("Line Value") AS m1, AGG("Products Sold") AS m2, AGG("Return Rate") AS m3
FROM model
GROUP BY ALL
HAVING m3 >= 0
