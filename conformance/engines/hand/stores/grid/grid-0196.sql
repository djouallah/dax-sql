SELECT o.state, SUM(f.sales_amount) FROM store_sales f LEFT JOIN store o ON f.store_id = o.store_id WHERE COALESCE(f.store_id, '') <> 'S2' AND o.store_id IS NOT NULL GROUP BY o.state
