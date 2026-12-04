SELECT o.item_id, SUM(f.return_amount) AS v FROM store_returns f JOIN item o ON f.item_id = o.item_id WHERE NOT (COALESCE(o.brand, '') = 'Acme') GROUP BY o.item_id
