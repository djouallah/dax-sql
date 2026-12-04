SELECT o.date_id, SUM(f.sales_amount) FROM store_sales f LEFT JOIN date_dim o ON f.sale_date_id = o.date_id WHERE f.sale_id IN ('SS2', 'SS1') AND o.date_id IS NOT NULL GROUP BY o.date_id
