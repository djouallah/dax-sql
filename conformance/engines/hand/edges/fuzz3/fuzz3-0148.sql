-- SUMMARIZECOLUMNS(Product[Brand], Region[Region], LEN(LEFT(UPPER(CONCATENATEX(VALUES(Weekend), ...
-- ASC)), 2))): neither reaches Date: the same string everywhere (never blank): every brand x region.
WITH w AS (SELECT DISTINCT Weekend FROM "Date" UNION ALL SELECT NULL),
c AS (SELECT length(left(upper(string_agg(coalesce(CASE WHEN Weekend THEN 'True' WHEN NOT Weekend THEN 'False' END, ''), '|' ORDER BY Weekend ASC NULLS FIRST)), 2)) AS m0 FROM w)
SELECT b.Brand, r.Region, c.m0
FROM (SELECT DISTINCT Brand FROM Product UNION SELECT NULL) b, (SELECT DISTINCT Region FROM Region UNION SELECT NULL) r, c
