-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 26)
SELECT Currency.Currency, COUNT(DISTINCT ExchangeRate.Rate) AS a1, AGG("Segment Customer Count AOV") AS m2, AGG("Sales Rolling 12M Manual") AS m3
FROM model
GROUP BY ROLLUP(Currency.Currency)
ORDER BY a1 DESC, Currency.Currency
