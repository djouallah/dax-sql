-- note: subtotals by category, and a grand total
SELECT Category.Category, Product.Color, AGG("Sales Amount") AS sales, GROUPING(Category.Category) AS all_categories, GROUPING(Product.Color) AS all_colors
FROM model GROUP BY ROLLUP(Category.Category, Product.Color)
