SELECT o.item_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN item o ON f.item_id = o.item_id WHERE o.brand = 'Beta' GROUP BY o.item_id
