-- note: year to date and prior year by year and month
SELECT 'Date'[Year], 'Date'[Month], AGG("Sales Amount") AS sales, AGG("Sales YTD") AS ytd, AGG("Sales PY") AS py FROM model GROUP BY ALL
