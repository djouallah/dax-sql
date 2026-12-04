-- Every partition of ALL(Name, CategoryKey) (the blank row included) whole, once: its rows.
SELECT count(*) FROM (SELECT DISTINCT Name, CategoryKey FROM Product UNION SELECT NULL, NULL)
