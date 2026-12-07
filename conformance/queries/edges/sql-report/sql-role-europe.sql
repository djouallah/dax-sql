-- roles: Europe
-- note: a role over regions: sales and the many-to-many target
SELECT Region.Region, Product.Brand, AGG("Sales Amount") AS sales, AGG("Target Amount") AS target FROM model GROUP BY ALL
