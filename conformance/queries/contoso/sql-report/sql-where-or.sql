-- note: one condition over two tables
SELECT Category.Category, AGG("Sales Amount") AS sales, AGG("Target Total") AS target FROM model WHERE Product.Color = 'Red' OR Customer.City = 'London' GROUP BY ALL
