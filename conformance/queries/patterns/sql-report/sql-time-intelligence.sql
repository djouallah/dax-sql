-- note: prior year, prior month and a moving average by month
SELECT 'Date'[Year], 'Date'[Month], AGG("Sales Amount") AS sales, AGG("Sales PY SPLY") AS py, AGG("Sales PM DateAdd") AS pm, AGG("Sales Moving Avg 3M") AS avg3 FROM model WHERE 'Date'[Year] = 2024 GROUP BY ALL
