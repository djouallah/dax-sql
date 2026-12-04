-- A filter on Returns' columns does not reach Sales; TREATAS onto Product[ProductKey] does.
SELECT (SELECT sum(Amount) FROM Sales),
       (SELECT sum(Amount) FROM Sales WHERE ProductKey IN (SELECT ProductKey FROM Returns)),
       (SELECT sum(Amount) FROM Sales),
       (SELECT sum(Amount) FROM Sales WHERE ProductKey IN (SELECT ProductKey + 0 FROM Returns))
