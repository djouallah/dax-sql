-- Bit functions round their arguments half away from zero; a shift count is taken modulo 64,
-- a negative count shifts the other way.
WITH a AS (SELECT round(2.5::DOUBLE)::BIGINT AS a25, round(3.5::DOUBLE)::BIGINT AS a35,
                  round(1.9::DOUBLE)::BIGINT AS s19)
SELECT a25 & 7, a35 & 7,
       CASE WHEN v1 >= 9223372036854775808::HUGEINT THEN v1 - 18446744073709551616::HUGEINT ELSE v1 END::BIGINT,
       CASE WHEN v2 >= 9223372036854775808::HUGEINT THEN v2 - 18446744073709551616::HUGEINT ELSE v2 END::BIGINT,
       (-8)::BIGINT >> (64 % 64),
       8::BIGINT >> (65 % 64)
FROM a, LATERAL (SELECT (1::HUGEINT << (s19 % 64)::INTEGER) & 18446744073709551615::HUGEINT AS v1,
                        (1::HUGEINT << (65 % 64)) & 18446744073709551615::HUGEINT AS v2)
