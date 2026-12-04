SELECT o.brand, SUM(f.return_amount) AS v FROM store_returns f JOIN item o ON f.item_id = o.item_id WHERE f.return_amount IN (10, 10) GROUP BY o.brand
