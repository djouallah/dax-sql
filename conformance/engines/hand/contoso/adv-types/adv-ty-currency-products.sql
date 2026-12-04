-- Fixed decimals (CURRENCY: 4 places): one times or divided by another, or plus/minus a decimal
-- number, is a decimal number (not rounded); one divided by a number is a fixed decimal (rounded to
-- 4 places); times a number, rounded to 4 places.
WITH c AS (SELECT round(1.0001::DECIMAL(38, 10), 4) AS a, round(0.3333::DECIMAL(38, 10), 4) AS b, round(10::DECIMAL(38, 10), 4) AS ten,
                  round(3::DECIMAL(38, 10), 4) AS three, round(2.5::DECIMAL(38, 10), 4) AS e, round(0.0001::DECIMAL(38, 10), 4) AS f,
                  round(1::DECIMAL(38, 10), 4) AS one)
SELECT a::DOUBLE * a::DOUBLE, round(b * 3, 4)::DOUBLE, round(ten / 3, 4)::DOUBLE, ten::DOUBLE / three::DOUBLE,
       round(e * 0.5, 4)::DOUBLE, f::DOUBLE * f::DOUBLE, one::DOUBLE - 0.00001::DOUBLE, (round(f / 3, 4) * 3)::DOUBLE
FROM c
