-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 99)
SELECT Customer.City, Date.Quarter, Date.Year, AGG("Best Customer Sales") AS m1
FROM model
WHERE Product.Color = 'Blue'
GROUP BY ALL
ORDER BY m1 DESC, Customer.City, Date.Quarter, Date.Year FETCH FIRST 5 ROWS WITH TIES
