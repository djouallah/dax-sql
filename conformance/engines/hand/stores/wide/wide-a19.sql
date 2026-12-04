SELECT d.d_year, SUM(s.sales_amount) AS total_sales
FROM store_sales s
LEFT JOIN date_dim d ON s.sale_date_id = d.date_id
GROUP BY d.d_year
