-- note: a currency dimension and a converted measure
SELECT Currency.Currency, 'Date'[Year], AGG("Sales Amount") AS sales, AGG("Sales USD") AS usd FROM model GROUP BY ALL
