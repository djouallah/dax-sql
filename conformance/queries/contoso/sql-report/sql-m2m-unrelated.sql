-- note: a dimension that does not reach the target: its total on every row
SELECT Product.Color, AGG("Target Total") AS target, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
