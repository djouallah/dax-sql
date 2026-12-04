-- Under x2 (SELECTEDMEASURE() * 2): ALL / REMOVEFILTERS clear the item, ALLSELECTED puts it back.
WITH q AS (SELECT sum(Qty) AS v FROM Sales)
SELECT v * 2, v, v * 2, v FROM q
