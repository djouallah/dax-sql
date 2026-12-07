-- note: sales by order date and by delivery date
SELECT 'Date'[Year], 'Date'[Quarter], AGG("Sales Amount") AS ordered, AGG("Sales By Delivery Date") AS delivered FROM model GROUP BY ALL
