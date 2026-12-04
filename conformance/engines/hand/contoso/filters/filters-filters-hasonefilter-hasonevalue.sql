-- The filter's colors that exist in Product: how many, one or not, one visible value or not.
WITH f AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue'))
SELECT (SELECT count(*) FROM f), (SELECT count(*) = 1 FROM f), (SELECT count(*) = 1 FROM f)
