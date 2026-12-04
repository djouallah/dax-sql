SELECT item_id, sum(sales_amount) FROM store_sales WHERE NOT (coalesce(sale_date_id, '') = 'D2024a') GROUP BY item_id
