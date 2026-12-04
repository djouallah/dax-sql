-- Direct Lake: every table on the one side of a relationship (item, date_dim, store, customers) carries its blank row,
-- so VALUES(key) = the distinct keys plus blank, DISTINCT(key) = the distinct keys alone
SELECT
  (SELECT COUNT(*) FROM (SELECT item_id FROM item UNION SELECT NULL)) - (SELECT COUNT(*) FROM (SELECT DISTINCT item_id FROM item)),
  (SELECT COUNT(*) FROM (SELECT date_id FROM date_dim UNION SELECT NULL)) - (SELECT COUNT(*) FROM (SELECT DISTINCT date_id FROM date_dim)),
  (SELECT COUNT(*) FROM (SELECT store_id FROM store UNION SELECT NULL)) - (SELECT COUNT(*) FROM (SELECT DISTINCT store_id FROM store)),
  (SELECT COUNT(*) FROM (SELECT customer_id FROM customers UNION SELECT NULL)) - (SELECT COUNT(*) FROM (SELECT DISTINCT customer_id FROM customers))
