-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 66)
SELECT AGG("Visual Prev Month Sales") AS m1, AGG("Budget Fiscal YTD") AS m2, AGG("Customer Sales Band") AS m3
FROM model
WHERE Date.Quarter NOT IN (3) AND Currency.Currency = 'Australian Dollar'
