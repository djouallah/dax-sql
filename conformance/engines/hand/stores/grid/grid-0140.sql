SELECT return_amount, SUM(return_amount) * 2 AS a, SUM(return_amount) + 1 AS b, COALESCE(SUM(return_amount), 0) AS c FROM store_returns GROUP BY return_amount
