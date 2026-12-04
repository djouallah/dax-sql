SELECT o.customer_id, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id WHERE f.item_id = 'I1' GROUP BY o.customer_id
