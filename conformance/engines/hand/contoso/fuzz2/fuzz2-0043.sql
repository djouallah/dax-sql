-- Per color (blank row included), no filter in the row context: RANKX of a constant ranks 1; the
-- total quantity plus the distinct names (the blank row left out).
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL)
SELECT Color, 1, (SELECT sum(Qty) FROM Sales) + (SELECT count(DISTINCT Name) FROM Product) FROM colors
