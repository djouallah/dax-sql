-- Each selected color adds the selection's sales.
WITH x AS (SELECT p.Color, s.Amount FROM Product p LEFT JOIN Sales s ON s.ProductKey = p.ProductKey WHERE p.Color IN ('Red', 'Blue'))
SELECT (SELECT count(DISTINCT Color) FROM x) * (SELECT sum(Amount) FROM x)
