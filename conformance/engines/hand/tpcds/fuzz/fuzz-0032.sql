-- the class and color pairs of the items; no filter reaches store from item: every store
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
SELECT i_class, i_color, (SELECT NULLIF(COUNT(*), 0) FROM store) AS m0
FROM (SELECT DISTINCT i_class, i_color FROM item UNION SELECT NULL, NULL)
WHERE m0 IS NOT NULL
