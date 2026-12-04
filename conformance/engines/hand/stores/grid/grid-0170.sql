SELECT o.brand, SUM(f.sales_amount) FROM store_sales f LEFT JOIN item o ON f.item_id = o.item_id WHERE COALESCE(o.item_id, '') <> 'I2' GROUP BY o.brand
