SELECT o.region, SUM(f.sales_amount) AS v FROM store_sales f JOIN customers o ON f.customer_id = o.customer_id WHERE f.item_id IS NOT NULL AND f.item_id <> '' GROUP BY o.region
