SELECT SUM(f.sales_amount) AS v FROM store_sales f JOIN customers o ON f.customer_id = o.customer_id
