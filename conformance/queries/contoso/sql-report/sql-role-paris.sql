-- roles: Paris
-- note: a role over customers: sales and the many-to-many target
SELECT Customer.City, Category.Category, AGG("Sales Amount") AS sales, AGG("Target Total") AS target FROM model GROUP BY ALL
