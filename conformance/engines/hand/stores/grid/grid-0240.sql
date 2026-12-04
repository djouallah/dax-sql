SELECT o.date_id, SUM(f.return_amount) AS v FROM store_returns f JOIN date_dim o ON f.return_date_id = o.date_id WHERE o.date_id <> 'D2024b' GROUP BY o.date_id
