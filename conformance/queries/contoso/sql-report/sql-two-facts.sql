-- note: two fact tables by shared dimensions
SELECT 'Date'[Year], Product.Color, AGG("Sales Amount") AS sales, AGG(Returned) AS returned FROM model GROUP BY ALL
