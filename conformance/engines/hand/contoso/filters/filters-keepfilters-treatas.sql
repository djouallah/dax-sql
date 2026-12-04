-- Kept: Red and (Red or Blue); replaced: Red or Blue.
WITH x AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT (SELECT sum(Amount) FROM x WHERE Color = 'Red' AND Color IN ('Red', 'Blue')),
       (SELECT sum(Amount) FROM x WHERE Color IN ('Red', 'Blue'))
