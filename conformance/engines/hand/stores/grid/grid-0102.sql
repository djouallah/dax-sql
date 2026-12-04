SELECT sum(sales_amount) FROM store_sales WHERE NOT (coalesce(sale_date_id, '') = 'D2023')
