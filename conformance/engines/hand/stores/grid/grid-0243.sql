SELECT SUM(f.return_amount) FROM store_returns f JOIN date_dim o ON f.return_date_id = o.date_id
