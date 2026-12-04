SELECT customer_id, sum(sales_amount) FROM store_sales WHERE NOT (coalesce(customer_id, '') = 'C3') OR customer_id IS NOT NULL GROUP BY customer_id
