-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 34)
SELECT dim_month.month, AGG("Demand with rooftop MW") AS m1, AGG("Emissions intensity") AS m2, AGG("Regional solar curtailed MWh") AS m3
FROM model
GROUP BY ALL
HAVING m2 > 0
ORDER BY m1 DESC, dim_month.month
