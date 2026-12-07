-- note: many-to-many budget by year and category
SELECT 'Date'[Year], Category.Category, AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
