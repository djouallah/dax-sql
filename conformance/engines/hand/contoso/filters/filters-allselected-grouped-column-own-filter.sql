-- Names of red products among Jersey and Cap; with a filter on Name, ALLSELECTED(Product[Name]) is the names
-- the query's filters keep (Name and Color).
WITH sel AS (SELECT DISTINCT Name FROM Product WHERE Color = 'Red' AND Name IN ('Jersey', 'Cap'))
SELECT s.Name, (SELECT count(*) FROM sel) FROM sel s
