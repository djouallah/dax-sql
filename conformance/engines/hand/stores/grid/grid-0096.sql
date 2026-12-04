SELECT sale_date_id, sum(sales_amount) FROM store_sales WHERE NOT (coalesce(item_id, '') = 'I2') GROUP BY sale_date_id
