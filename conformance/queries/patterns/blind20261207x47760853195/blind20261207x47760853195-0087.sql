-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 87)
SELECT Currency.Currency, Subcategory.Subcategory, Product.Color, AGG("Context Sum Of Largest Orders") AS m1
FROM model
WHERE Account.Account = 'Account 20'
GROUP BY ALL
ORDER BY m1 DESC, Currency.Currency, Subcategory.Subcategory, Product.Color
