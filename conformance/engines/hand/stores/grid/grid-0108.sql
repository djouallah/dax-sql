SELECT sales_amount, sum(sales_amount) FROM store_sales GROUP BY ROLLUP (sales_amount) ORDER BY sales_amount IS NULL, sales_amount
