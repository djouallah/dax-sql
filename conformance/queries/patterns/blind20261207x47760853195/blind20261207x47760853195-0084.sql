-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 84)
SELECT Customer.Gender, Date."Fiscal Year", AGG("ABC Product Cumulative %") AS m1, SUM(Budget.Budget) AS a2, AGG("Inventory Avg Month End") AS m3
FROM model
WHERE Currency.Currency = 'US Dollar' AND Customer.Country NOT IN ('United States')
GROUP BY ALL
HAVING a2 <> 0
