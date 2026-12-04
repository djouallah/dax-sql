SELECT o.store_id, f.customer_id, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN store o ON f.store_id = o.store_id GROUP BY o.store_id, f.customer_id
