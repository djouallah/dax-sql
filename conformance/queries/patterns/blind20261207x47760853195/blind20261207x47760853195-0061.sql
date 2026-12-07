-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 61)
SELECT AGG("Basket Bike Attach %") AS m1, AVG(Inventory."On Hand") AS a2, AGG("Customers Avg Active Months") AS m3
FROM model
WHERE Account.Account IN ('Account 15', 'Account 16', 'Account 04') AND Category.Category = 'Components'
