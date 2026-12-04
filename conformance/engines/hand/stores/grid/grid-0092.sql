SELECT sale_date_id, sum(sales_amount) FROM store_sales WHERE coalesce(item_id, '') = 'I1' GROUP BY sale_date_id
