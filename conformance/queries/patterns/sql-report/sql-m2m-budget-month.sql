-- note: many-to-many on year-month: budget beside sales by month
SELECT 'Date'[Year], 'Date'[Month], AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
