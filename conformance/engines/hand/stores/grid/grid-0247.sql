SELECT o.date_id, f.return_id, SUM(f.return_amount) FROM store_returns f LEFT JOIN date_dim o ON f.return_date_id = o.date_id GROUP BY o.date_id, f.return_id
