SELECT item_id, coalesce(sum(sales_amount), 0) * 2, coalesce(sum(sales_amount), 0) + 1, coalesce(sum(sales_amount), 0) FROM store_sales GROUP BY item_id
