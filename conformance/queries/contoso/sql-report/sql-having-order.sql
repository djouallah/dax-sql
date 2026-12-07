-- note: HAVING on a measure and ORDER BY it
SELECT Product.Name, AGG("Sales Amount") AS sales, AGG(Orders) AS orders FROM model GROUP BY ALL HAVING orders > 1 ORDER BY sales DESC, Product.Name
