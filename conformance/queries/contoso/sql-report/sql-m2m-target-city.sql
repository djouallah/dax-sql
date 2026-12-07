-- note: many-to-many: sales grouped by the target table's own city
SELECT CityTarget.City, AGG("Sales Amount") AS sales, AGG("Target Total") AS target FROM model GROUP BY ALL
