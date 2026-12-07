-- note: two dimensions over a both-way relationship
SELECT Customer.Segment, Product.Brand, AGG("Sales Amount") AS sales, AGG(Customers) AS customers, AGG("Avg Per Customer") AS per_customer FROM model GROUP BY ALL
