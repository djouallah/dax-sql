-- note: a bridge dimension beside the customer's own column
SELECT Account."Account Type", Customer.Country, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
