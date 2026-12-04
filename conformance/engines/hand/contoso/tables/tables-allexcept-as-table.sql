-- ALLEXCEPT as a table is the whole table with its blank row (every row is a group: keys are unique), whatever the filters.
SELECT (SELECT count(*) + 1 FROM Product), (SELECT count(*) + 1 FROM Product), (SELECT count(*) + 1 FROM Product),
       (SELECT string_agg(coalesce(Name, ''), ',' ORDER BY Name NULLS FIRST) FROM (SELECT Name FROM Product UNION ALL SELECT NULL)),
       (SELECT count(*) + 1 FROM Customer)
