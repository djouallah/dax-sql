SELECT sale_date_id, sum(sales_amount) * 2 AS a, coalesce(sum(sales_amount), 0) + 1 AS b, coalesce(sum(sales_amount), 0) AS c FROM store_sales GROUP BY sale_date_id
