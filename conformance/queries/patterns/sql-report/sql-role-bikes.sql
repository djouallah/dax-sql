-- roles: Bikes
-- note: a role over categories, with the budget
SELECT 'Date'[Year], Category.Category, AGG("Sales Amount") AS sales, AGG("Budget Amount") AS budget FROM model GROUP BY ALL
