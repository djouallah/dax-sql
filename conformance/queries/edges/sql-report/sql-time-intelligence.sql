-- note: year to date, prior year and growth by year and quarter
SELECT 'Date'[Year], 'Date'[Quarter], AGG("Sales Amount") AS sales, AGG("Sales YTD") AS ytd, AGG("Sales PY") AS py, AGG("Sales YoY %") AS yoy FROM model GROUP BY ALL
