-- note: a customer filter reaches sales, not returns
SELECT Category.Category, AGG(Returned) AS returned, AGG(Quantity) AS qty FROM model WHERE Customer.City = 'Paris' GROUP BY ALL
