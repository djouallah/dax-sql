-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 85)
SELECT Account."Account Type", Date.Year, Customer.Country, AGG("Customers Avg Days Between Orders") AS m1, MAX(ExchangeRate.Rate) AS a2, AGG(Snapshots) AS m3, GROUPING(Customer.Country) AS subtotal
FROM model
WHERE Customer.Gender IN ('M', 'F')
GROUP BY ROLLUP(Account."Account Type", Date.Year, Customer.Country)
