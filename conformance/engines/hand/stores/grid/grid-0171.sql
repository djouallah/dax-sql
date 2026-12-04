SELECT o.brand, SUM(f.sales_amount) FROM store_sales f LEFT JOIN item o ON f.item_id = o.item_id WHERE f.customer_id = 'C1' GROUP BY o.brand
