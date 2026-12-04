SELECT customer_id, sum(sales_amount) FROM store_sales WHERE item_id IS NOT NULL GROUP BY customer_id
