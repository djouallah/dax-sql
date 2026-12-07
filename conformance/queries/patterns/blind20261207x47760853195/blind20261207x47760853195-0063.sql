-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 63)
SELECT Currency.Currency, Account.Account, AGG("Sales Moving Avg 3M") AS m1, AGG("Sales Last Day With Sales") AS m2, AGG("Customers Lost 90d") AS m3
FROM model
GROUP BY ALL
