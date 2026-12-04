-- Customer is on the one side of Sales: VALUES and ALL have its blank row, DISTINCT, ALLNOBLANKROW and
-- the table do not.
SELECT (SELECT count(*) FROM (SELECT DISTINCT * FROM Customer)) + 1,
       (SELECT count(*) FROM (SELECT DISTINCT * FROM Customer)),
       (SELECT count(*) FROM Customer),
       (SELECT count(*) FROM (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL)),
       (SELECT count(DISTINCT Customer) + max(CASE WHEN Customer IS NULL THEN 1 ELSE 0 END) FROM Customer)
