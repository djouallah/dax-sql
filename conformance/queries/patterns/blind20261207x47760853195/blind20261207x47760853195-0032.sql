-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 32)
SELECT Subcategory.Subcategory, Customer.Country, Date.Quarter, AGG("Segment Customer Sales") AS m1
FROM model
WHERE Product.Brand <> 'Fabrikam' AND Account."Account Type" <> 'Single'
GROUP BY ALL
