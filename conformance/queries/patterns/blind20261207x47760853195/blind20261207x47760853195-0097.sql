-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 97)
SELECT Date.Month, AGG("Accounts Held Bridge") AS m1
FROM model
WHERE Currency.Currency IN ('Australian Dollar', 'Euro') AND Subcategory.Subcategory = 'Shorts'
GROUP BY ALL
