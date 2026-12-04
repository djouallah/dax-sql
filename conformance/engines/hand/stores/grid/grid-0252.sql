SELECT o.item_id, (SELECT SUM(a.return_amount) FROM store_returns a WHERE a.item_id = o.item_id), (SELECT SUM(b.sales_amount) FROM store_sales b WHERE b.item_id = o.item_id) FROM item o
