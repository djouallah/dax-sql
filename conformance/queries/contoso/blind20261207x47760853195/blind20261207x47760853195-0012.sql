-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 12)
SELECT MAX(Sales.Qty) AS a1
FROM model
WHERE (Customer.Customer = 'Alice' OR Customer.Customer <> 'Chloe') AND Product.Color <> 'Black'
