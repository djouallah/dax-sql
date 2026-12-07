-- note: many-to-many: a filter on the target table's city, groups by customer
SELECT Customer.Customer, AGG("Sales Amount") AS sales, AGG("Target Total") AS target FROM model WHERE CityTarget.City = 'Paris' GROUP BY ALL
