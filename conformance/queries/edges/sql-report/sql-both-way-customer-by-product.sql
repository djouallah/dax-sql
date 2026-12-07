-- note: both-way customer relationship: customers counted by a product filter
SELECT Customer.City, AGG(Customers) AS customers, AGG("Sales Amount") AS sales FROM model WHERE Product.Brand = 'Fabrikam' GROUP BY ALL
