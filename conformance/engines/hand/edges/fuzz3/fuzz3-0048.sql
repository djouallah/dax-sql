-- [Share In Scope] is 1: neither Product column is in scope under ADDCOLUMNS. Colors (one blank: the
-- product of no color and the blank row; empty text apart) x regions (and the blank row).
WITH col AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
rg AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL)
SELECT col.Color, rg.Region, coalesce(1, 0) FROM col, rg
