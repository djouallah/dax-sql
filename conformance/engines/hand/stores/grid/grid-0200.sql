SELECT o.store_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN store o ON f.store_id = o.store_id WHERE f.customer_id = 'C2' GROUP BY o.store_id
