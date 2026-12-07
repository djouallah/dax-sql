-- note: a measure on the inactive ship-date relationship beside the active one
SELECT 'Date'[Year], 'Date'[Quarter], AGG("Sales Amount") AS ordered, AGG("Sales by Ship Date") AS shipped FROM model GROUP BY ALL
