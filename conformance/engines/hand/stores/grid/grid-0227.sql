SELECT o.brand, SUM(f.return_amount) AS v FROM store_returns f LEFT JOIN item o ON f.item_id = o.item_id WHERE f.item_id IS NOT NULL AND f.item_id <> '' GROUP BY o.brand
