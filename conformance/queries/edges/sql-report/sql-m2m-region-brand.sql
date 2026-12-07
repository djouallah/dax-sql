-- note: many-to-many beside a snowflake: target and sales by region and brand
SELECT Region.Region, Product.Brand, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
