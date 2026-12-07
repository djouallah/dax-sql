-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 95)
SELECT StoreProfile.Format, Country.Country, Date.Year, AGG("Total Cost") AS m1
FROM model
GROUP BY ROLLUP(StoreProfile.Format, Country.Country, Date.Year)
ORDER BY m1 DESC, StoreProfile.Format, Country.Country, Date.Year
