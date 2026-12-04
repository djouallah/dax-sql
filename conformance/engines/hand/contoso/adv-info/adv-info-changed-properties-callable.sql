-- ISEMPTY of a FILTER keeping no row.
SELECT NOT EXISTS (SELECT 1 WHERE false)
