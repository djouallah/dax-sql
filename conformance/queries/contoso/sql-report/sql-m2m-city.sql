-- note: many-to-many: CityTarget's target by the customer city it is related to, beside sales
SELECT Customer.City, AGG("Target Total") AS target, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
