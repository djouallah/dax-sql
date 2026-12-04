SELECT customer_id, sum(sales_amount) FROM store_sales WHERE coalesce(sale_id, '') <> 'SS3' OR sale_id IS NOT NULL GROUP BY customer_id
