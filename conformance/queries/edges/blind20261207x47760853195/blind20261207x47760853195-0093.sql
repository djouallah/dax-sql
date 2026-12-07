-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 93)
SELECT StoreProfile.Format, AGG("Customers No Blank") AS m1
FROM model
WHERE StoreProfile.Manager IS NULL AND (StoreProfile.Manager = 'Dana Whitfield' OR Region.Region = 'Americas')
GROUP BY ALL
ORDER BY m1 DESC, StoreProfile.Format FETCH FIRST 5 ROWS WITH TIES
