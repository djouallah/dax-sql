SELECT c.Customer, coalesce(round((SELECT sum(ReturnQty) FROM Returns), 1), 0) FROM (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL) c
