SELECT o.region, SUM(f.sales_amount) AS v FROM store_sales f JOIN customers o ON f.customer_id = o.customer_id WHERE COALESCE(o.region, '') <> 'EAST' GROUP BY o.region
