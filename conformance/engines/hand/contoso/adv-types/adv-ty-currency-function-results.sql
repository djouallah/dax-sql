-- Over fixed decimals (CURRENCY: rounded to 4 places): INT floors, ROUND, ABS; SQRT and POWER are
-- decimal numbers; a fixed decimal divided by a number, and MOD, are fixed decimals (4 places).
WITH c AS (SELECT round(2.5::DECIMAL(38, 10), 4) AS c25, round(2.55555::DECIMAL(38, 10), 4) AS c255, round(-1.5::DECIMAL(38, 10), 4) AS cm15,
                  round(2::DECIMAL(38, 10), 4) AS c2, round(7::DECIMAL(38, 10), 4) AS c7, round(10::DECIMAL(38, 10), 4) AS c10,
                  round(1.1::DECIMAL(38, 10), 4) AS c11, round(1.00005::DECIMAL(38, 10), 4) AS c100005)
SELECT floor(c25)::DOUBLE, round(c255, 3)::DOUBLE, abs(cm15)::DOUBLE, sqrt(c2::DOUBLE), round(c7 / 0.3, 4)::DOUBLE,
       round(c10 - 3 * floor(c10 / 3), 4)::DOUBLE, pow(c11::DOUBLE, 2), (c100005 + c100005)::DOUBLE
FROM c
