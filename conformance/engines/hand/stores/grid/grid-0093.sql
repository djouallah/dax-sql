SELECT sale_date_id, sum(sales_amount) FROM store_sales WHERE NOT (coalesce(customer_id, '') = 'C2') AND item_id IN ('I2', 'I1') GROUP BY sale_date_id
