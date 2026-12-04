-- Product, Customer, Category and Account are each on the one side of a relationship: on Direct
-- Lake each has its blank row, which VALUES and ALL count and COUNTROWS of the table, DISTINCT and
-- ALLNOBLANKROW do not.
SELECT (SELECT COUNT(*) FROM Product),
       (SELECT COUNT(*) + 1 FROM Product),
       (SELECT COUNT(*) + 1 FROM Product),
       (SELECT COUNT(*) FROM Product),
       (SELECT COUNT(DISTINCT ProductKey) + 1 FROM Product),
       (SELECT COUNT(DISTINCT ProductKey) FROM Product),
       (SELECT COUNT(DISTINCT CustomerKey) + 1 FROM Customer),
       (SELECT COUNT(DISTINCT Category) + 1 FROM Category),
       (SELECT COUNT(DISTINCT Account) + 1 FROM Account)
