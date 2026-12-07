-- note: subtotals of a many-to-many measure by brand within region
SELECT Region.Region, Product.Brand, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales, GROUPING(Product.Brand) AS region_total, GROUPING(Region.Region) AS grand_total
FROM model GROUP BY ROLLUP(Region.Region, Product.Brand)
