SELECT o.item_id, SUM(f.return_amount) AS v FROM store_returns f JOIN item o ON f.item_id = o.item_id WHERE COALESCE(f.return_amount, 0) < 10 GROUP BY o.item_id
