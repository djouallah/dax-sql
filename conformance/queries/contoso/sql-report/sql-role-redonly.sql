-- roles: RedOnly
-- note: a role over products
SELECT Category.Category, AGG("Sales Amount") AS sales, AGG("Product Count") AS products, AGG("All Sales") AS all_sales FROM model GROUP BY ALL
