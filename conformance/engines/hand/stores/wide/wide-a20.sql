SELECT (SELECT SUM(s.sales_amount)
        FROM store_sales s
        JOIN date_dim d ON s.sale_date_id = d.date_id
        WHERE d.d_year = 2024) AS total_sales
