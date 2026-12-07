-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 76)
SELECT Date.Year, AGG("ABC Product Cumulative %") AS m1, AGG(Margin) AS m2
FROM model
WHERE Account.Account = 'Account 21' AND Subcategory.Subcategory IS NULL
GROUP BY ROLLUP(Date.Year)
HAVING m1 > 0
