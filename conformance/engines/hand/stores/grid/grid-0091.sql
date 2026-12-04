SELECT sale_date_id, item_id, sum(sales_amount) FROM store_sales WHERE true GROUP BY sale_date_id, item_id
