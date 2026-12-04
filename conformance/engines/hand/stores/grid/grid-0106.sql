SELECT item_id, sum(sales_amount) FROM store_sales WHERE true GROUP BY item_id ORDER BY sum(sales_amount) DESC NULLS LAST, item_id IS NOT NULL, item_id
