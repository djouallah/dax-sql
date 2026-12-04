SELECT amount, SUM(amount) AS v FROM orders WHERE order_id IN ('O3','O2') OR customer_id IN ('C2','C3') GROUP BY amount
