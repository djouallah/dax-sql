SELECT item_id, sum(sales_amount) FROM store_sales WHERE true GROUP BY item_id ORDER BY item_id IS NOT NULL, item_id
