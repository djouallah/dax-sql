-- roles: Retail
-- note: a role over a both-way customer dimension
SELECT Product.Brand, AGG("Sales Amount") AS sales, AGG(Customers) AS customers, AGG("Share In Scope") AS share FROM model GROUP BY ALL
