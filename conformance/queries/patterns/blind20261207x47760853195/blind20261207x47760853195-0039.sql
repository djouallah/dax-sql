-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 39)
SELECT Customer.Gender, Date."Fiscal Year", Category.Category, AGG("Segment Customer Count") AS m1, AGG("Orders Active In Period") AS m2, AGG("Cumulative Sales Window") AS m3
FROM model
WHERE Date.Month = 10 AND Product.Color <> 'Red'
GROUP BY Customer.Gender, Date."Fiscal Year", ROLLUP(Category.Category)
