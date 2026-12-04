SELECT customer_id, sum(sales_amount) FROM store_sales WHERE item_id IN ('I1', 'I1') GROUP BY customer_id
