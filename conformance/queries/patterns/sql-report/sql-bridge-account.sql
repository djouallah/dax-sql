-- note: many-to-many through a bridge: sales and customers by account
SELECT Account.Account, AGG("Sales Amount") AS sales, AGG(Customers) AS customers FROM model GROUP BY ALL
