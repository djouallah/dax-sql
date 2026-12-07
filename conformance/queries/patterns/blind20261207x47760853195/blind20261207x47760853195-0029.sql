-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 29)
SELECT Category.Category, Currency.Currency, Product.Color, AGG("List Price Amount Related") AS m1
FROM model
GROUP BY ALL
