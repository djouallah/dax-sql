SELECT sum(sales_amount) AS v FROM store_sales WHERE NOT (coalesce(sale_id, '') = 'SS2')
