SELECT sale_date_id, sum(sales_amount) FROM store_sales WHERE NOT (coalesce(sale_id, '') = 'SS5') OR sale_date_id IS NOT NULL GROUP BY sale_date_id
