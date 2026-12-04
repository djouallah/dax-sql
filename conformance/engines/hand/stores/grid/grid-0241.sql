SELECT o.date_id, SUM(f.return_amount) FROM store_returns f JOIN date_dim o ON f.return_date_id = o.date_id WHERE f.item_id <> 'I1' GROUP BY o.date_id
