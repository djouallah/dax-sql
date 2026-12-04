SELECT o.region, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id WHERE NOT (COALESCE(f.store_id, '') = 'S1') GROUP BY o.region
