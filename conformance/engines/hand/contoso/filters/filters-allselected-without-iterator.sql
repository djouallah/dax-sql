-- The products the outer filters keep; every name (blank row included).
SELECT (SELECT count(*) FROM Product WHERE Color IN ('Red', 'Blue') AND CategoryKey IN (1, 2)),
       (SELECT count(*) FROM (SELECT DISTINCT Name FROM Product UNION SELECT NULL))
