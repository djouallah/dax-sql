SELECT i.brand, d.d_year, SUM(s.sales_amount) AS c1, 1 AS present
FROM store_sales s
LEFT JOIN item i ON s.item_id = i.item_id
LEFT JOIN date_dim d ON s.sale_date_id = d.date_id
GROUP BY i.brand, d.d_year
