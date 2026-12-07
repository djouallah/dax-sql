-- note: many-to-many: a product filter, which reaches sales and not the target
SELECT Customer.City, AGG("Target Total") AS target, AGG("Sales Amount") AS sales FROM model WHERE Product.Color = 'Red' GROUP BY ALL
