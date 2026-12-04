SELECT c.region, SUM(s.sales_amount) AS total_sales
FROM store_sales s
LEFT JOIN customers c ON s.customer_id = c.customer_id
GROUP BY c.region
