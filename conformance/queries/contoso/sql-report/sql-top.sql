-- note: the top products by sales, ties kept
SELECT Product.Name, AGG("Sales Amount") AS sales FROM model GROUP BY ALL ORDER BY sales DESC FETCH FIRST 2 ROWS WITH TIES
