SELECT i.brand, d.d_year, SUM(r.return_amount) AS c1, 1 AS present
FROM store_returns r
LEFT JOIN item i ON r.item_id = i.item_id
LEFT JOIN date_dim d ON r.return_date_id = d.date_id
GROUP BY i.brand, d.d_year
