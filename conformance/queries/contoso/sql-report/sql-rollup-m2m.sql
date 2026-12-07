-- note: subtotals of a many-to-many measure
SELECT Customer.City, Customer.Customer, AGG("Target Total") AS target, AGG("Sales Amount") AS sales, GROUPING(Customer.Customer) AS city_total
FROM model GROUP BY Customer.City, ROLLUP(Customer.Customer)
