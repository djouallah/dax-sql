SELECT item_id, sum(sales_amount) FROM store_sales WHERE store_id IN ('S2', 'S1') GROUP BY item_id
