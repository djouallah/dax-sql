-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 13)
SELECT Date.Quarter, AGG("Products Sold") AS m1, AGG("Red Sales Kept") AS m2, AGG("Share of Category") AS m3
FROM model
GROUP BY ALL
