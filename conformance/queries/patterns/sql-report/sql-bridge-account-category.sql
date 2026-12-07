-- note: a bridge dimension beside a product dimension
SELECT Account."Account Type", Category.Category, AGG("Sales Amount") AS sales, AGG("Total Quantity") AS qty FROM model GROUP BY ALL
