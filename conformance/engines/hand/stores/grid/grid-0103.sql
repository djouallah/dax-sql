SELECT * FROM (SELECT item_id, sum(sales_amount) FROM store_sales WHERE true GROUP BY item_id) s(k, v) WHERE coalesce(v, 0) > 0
