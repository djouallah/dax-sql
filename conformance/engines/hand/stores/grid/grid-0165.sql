SELECT o.item_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN item o ON f.item_id = o.item_id WHERE o.item_id IN ('I2', 'I1') GROUP BY o.item_id
