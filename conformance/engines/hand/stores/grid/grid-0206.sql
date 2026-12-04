SELECT o.region, f.sale_date_id, SUM(f.sales_amount) AS v FROM store_sales f JOIN customers o ON f.customer_id = o.customer_id GROUP BY o.region, f.sale_date_id
