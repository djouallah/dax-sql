-- note: subtotals by category and class
SELECT item.i_category, item.i_class, AGG("Store Revenue") AS store, AGG("Store Profit % by Item Category") AS pct, GROUPING(item.i_class) AS category_total
FROM model GROUP BY ROLLUP(item.i_category, item.i_class)
