-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 41)
SELECT Date.Quarter, AGG("Sales without Account Bridge") AS m1
FROM model
WHERE Subcategory.Subcategory <> 'Gloves' AND Account.Account NOT IN ('Account 12')
GROUP BY ALL
ORDER BY m1 DESC, Date.Quarter
