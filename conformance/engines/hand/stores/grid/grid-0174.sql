SELECT o.item_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN item o ON f.item_id = o.item_id WHERE f.sale_date_id IN ('D2024a', 'D2024a') GROUP BY o.item_id
