SELECT item_id, sale_id, sum(sales_amount) FROM store_sales WHERE true GROUP BY item_id, sale_id
