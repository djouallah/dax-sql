SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE item_id IN ('I2', 'I1') GROUP BY sale_date_id 
