-- note: HAVING on a margin, ordered
SELECT Store.Store, AGG("Sales Amount") AS sales, AGG(Margin) AS margin FROM model GROUP BY ALL HAVING margin > 0 ORDER BY sales DESC, Store.Store
