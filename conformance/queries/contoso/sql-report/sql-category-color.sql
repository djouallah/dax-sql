-- note: measures by two dimension tables
SELECT Category.Category, Product.Color, AGG("Sales Amount") AS sales, AGG(Quantity) AS qty, AGG(Orders) AS orders
FROM model GROUP BY ALL
