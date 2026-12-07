-- note: many-to-many on brand: target beside sales by brand
SELECT Product.Brand, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales, AGG("Sales vs Target") AS vs FROM model GROUP BY ALL
