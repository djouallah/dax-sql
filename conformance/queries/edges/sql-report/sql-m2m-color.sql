-- note: many-to-many: the target by product color, each color through its brands
SELECT Product.Color, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
