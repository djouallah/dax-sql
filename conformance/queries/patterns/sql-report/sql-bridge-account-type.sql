-- note: many-to-many through a bridge: by account type, a customer counted once in each type
SELECT Account."Account Type", AGG("Sales Amount") AS sales, AGG(Customers) AS customers, AGG(Orders) AS orders FROM model GROUP BY ALL
