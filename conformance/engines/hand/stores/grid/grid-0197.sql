SELECT o.state, f.item_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN store o ON f.store_id = o.store_id WHERE o.store_id IS NOT NULL GROUP BY o.state, f.item_id
