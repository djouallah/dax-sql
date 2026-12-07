-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 65)
SELECT Date.Month, AGG("Inventory Closing Month") AS m1
FROM model
WHERE (Account."Account Type" = 'Joint' OR Account."Account Type" IN ('Single', 'Joint')) AND Customer.Country = 'United States'
GROUP BY ALL
