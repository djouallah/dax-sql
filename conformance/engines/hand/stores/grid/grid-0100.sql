SELECT item_id, sum(sales_amount) FROM store_sales WHERE coalesce(customer_id, '') = 'C3' AND sales_amount IN (50, 25) GROUP BY item_id
