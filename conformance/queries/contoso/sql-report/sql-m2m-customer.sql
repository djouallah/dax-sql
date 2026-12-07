-- note: many-to-many: the target of each customer's city, by customer
SELECT Customer.Customer, Customer.City, AGG("Target Total") AS target FROM model GROUP BY ALL
