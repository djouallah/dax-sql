-- note: both-way customer relationship: products grouped under a customer filter
SELECT Product.Brand, Product.Color, AGG(Lines) AS lines, AGG("Total Quantity") AS qty FROM model WHERE Customer.Segment = 'Retail' GROUP BY ALL
