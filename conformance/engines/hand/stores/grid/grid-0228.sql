SELECT o.brand, f.item_id, SUM(f.return_amount) AS v FROM store_returns f LEFT JOIN item o ON f.item_id = o.item_id GROUP BY o.brand, f.item_id
