SELECT return_amount, SUM(return_amount) AS v FROM store_returns WHERE COALESCE(return_date_id,'') = 'D2024a' OR COALESCE(return_date_id,'') <> 'D2023' GROUP BY return_amount
