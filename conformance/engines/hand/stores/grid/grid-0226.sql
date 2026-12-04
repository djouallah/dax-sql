SELECT o.brand, SUM(f.return_amount) AS v FROM store_returns f LEFT JOIN item o ON f.item_id = o.item_id WHERE o.brand IS NOT NULL AND o.brand <> '' GROUP BY o.brand
