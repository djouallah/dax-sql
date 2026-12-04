-- the segments (stored blank, empty text, and the Customer table's blank row as one blank) sorted,
-- joined with '|', upper-cased, the first 4 characters, their length
WITH v AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL)
SELECT length(left(upper(string_agg(coalesce(Segment, ''), '|' ORDER BY Segment NULLS FIRST)), 4)) FROM v
