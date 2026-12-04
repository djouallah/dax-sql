SELECT customer_id, sum(sales_amount) FROM store_sales WHERE customer_id IN ('C1', 'C3') AND coalesce(item_id, '') = 'I2' GROUP BY customer_id
