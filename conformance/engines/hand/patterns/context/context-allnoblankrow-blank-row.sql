-- Product and Customer are on the one side of relationships: ALL and VALUES count their blank row,
-- ALLNOBLANKROW and DISTINCT do not.
SELECT (SELECT count(*) + 1 FROM Product), (SELECT count(*) FROM Product),
       (SELECT count(DISTINCT CustomerKey) + 1 FROM Customer), (SELECT count(DISTINCT CustomerKey) FROM Customer),
       (SELECT count(DISTINCT ProductKey) + 1 FROM Product), (SELECT count(DISTINCT ProductKey) FROM Product)
