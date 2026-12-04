SELECT o.brand, SUM(f.return_amount) AS v FROM store_returns f JOIN item o ON f.item_id = o.item_id WHERE o.item_id IN ('I1', 'I1') GROUP BY o.brand
