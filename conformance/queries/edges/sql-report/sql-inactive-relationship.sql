-- note: shipped and unshipped measures by order month
SELECT 'Date'[Year], 'Date'[Month Name], AGG("Sales Amount") AS sales, AGG("Shipped Amount") AS shipped, AGG("Unshipped Lines") AS unshipped FROM model GROUP BY ALL
