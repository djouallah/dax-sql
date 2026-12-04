-- Math functions of a blank give a blank, but EXP, which takes it as 0.
WITH b AS (SELECT NULL::DOUBLE AS x)
SELECT abs(x), sign(x), floor(x), round(x, 2), sqrt(x), exp(coalesce(x, 0)), pow(x, 2), x - 3 * floor(x / 3), trunc(x),
       ceil(x / 1) * 1, floor(x / 1) * 1, round(x / 2) * 2, ceil(x / 2) * 2, trunc(x / 2)
FROM b
