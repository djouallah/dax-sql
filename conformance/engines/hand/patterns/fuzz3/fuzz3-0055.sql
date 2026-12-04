-- VALUES(Subcategory[Subcategory]) with its blank row, joined by | in ascending order.
WITH v AS (SELECT DISTINCT Subcategory AS x FROM Subcategory UNION ALL SELECT NULL)
SELECT length(left(upper(string_agg(coalesce(x, ''), '|' ORDER BY x ASC NULLS FIRST)), 4)) FROM v
