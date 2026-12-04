-- Tenfold = [Sales Amount] * 10; Scale (precedence 20) wraps it.
WITH t AS (SELECT sum(Amount) AS v FROM Sales)
SELECT v * 10, v * 10 + 1, v * 10 * 2 FROM t
