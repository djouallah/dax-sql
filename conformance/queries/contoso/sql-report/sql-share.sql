-- note: a share of category beside the amount
SELECT Category.Category, Product.Color, AGG("Sales Amount") AS sales, AGG("Share of Category") AS share FROM model GROUP BY ALL
