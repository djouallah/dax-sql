-- StoreProfile[Format] (stored blank and the blank row as one blank, empty text apart), and
-- UNION of VALUES('Date'[Month]) twice: months and the Date table's blank row, twice
WITH f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
m AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL)
SELECT (SELECT max("Unit Price") FROM Sales),
  (SELECT length(left(upper(string_agg(coalesce(Format, ''), '|' ORDER BY Format NULLS FIRST)), 3)) FROM f),
  (SELECT 2 * count(*) FROM m)
