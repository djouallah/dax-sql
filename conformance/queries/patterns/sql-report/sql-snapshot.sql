-- note: semi-additive stock by month
SELECT 'Date'[Year], 'Date'[Month], AGG("Inventory Closing Month") AS closing, AGG("Stock On Hand") AS on_hand FROM model WHERE 'Date'[Year] = 2023 GROUP BY ALL
