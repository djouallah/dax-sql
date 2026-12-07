-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 26)
SELECT StoreProfile.Format, COUNT(DISTINCT StoreVisit.Visitors) AS a1, AGG("Margin %") AS m2, AGG("Sales YTD") AS m3
FROM model
GROUP BY ROLLUP(StoreProfile.Format)
ORDER BY a1 DESC, StoreProfile.Format
