SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE sale_date_id IN ('D2024a', 'D2023') OR NOT (store_id IS NULL OR store_id = '') GROUP BY customer_id 
