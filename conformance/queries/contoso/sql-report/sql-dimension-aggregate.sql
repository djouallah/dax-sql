-- note: an aggregate of a dimension's column by another dimension
SELECT Customer.City, AVG(Product.Price) AS avg_price, AGG("Avg Price") AS measure_avg, AGG("Product Count") AS products FROM model GROUP BY ALL
