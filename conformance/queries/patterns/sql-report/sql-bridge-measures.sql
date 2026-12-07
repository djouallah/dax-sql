-- note: the bridge measures written three ways
SELECT Account."Account Type", AGG("Sales via Account Iteration") AS iterated, AGG("Sales without Account Bridge") AS without, AGG("Accounts with Sales Bridge") AS with_sales FROM model GROUP BY ALL
