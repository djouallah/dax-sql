-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 69)
-- roles: RedOnly
SELECT Date.Quarter, Date.Year, AGG("Products Sold") AS m1, AGG("Big Orders") AS m2
FROM model
WHERE Date.Quarter IN (3, 4, 1) AND Date.Month <> 1
GROUP BY ALL
