-- note: a customer filter back through the both-way bridge to accounts
SELECT Account."Account Type", AGG("Accounts Held Bridge") AS accounts FROM model WHERE Customer.Country = 'France' GROUP BY ALL
