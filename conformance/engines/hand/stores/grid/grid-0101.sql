SELECT item_id, sum(sales_amount) FROM store_sales WHERE sale_id IN ('SS4', 'SS5') OR coalesce(sales_amount, 0) >= 50 GROUP BY item_id
