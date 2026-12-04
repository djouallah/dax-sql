-- 64-bit two's complement: a left shift keeps the low 64 bits, a count is taken modulo 64,
-- a negative count shifts the other way; arguments are rounded half away from zero.
WITH s AS (SELECT (1::HUGEINT << (63 % 64)) & 18446744073709551615::HUGEINT AS l63,
                  (1::HUGEINT << (64 % 64)) & 18446744073709551615::HUGEINT AS l64,
                  (1::HUGEINT << (3 % 64)) & 18446744073709551615::HUGEINT AS r_neg3)
SELECT (-8)::BIGINT & 7, (-8)::BIGINT | 1, xor((-1)::BIGINT, 5),
       CASE WHEN l63 >= 9223372036854775808::HUGEINT THEN l63 - 18446744073709551616::HUGEINT ELSE l63 END::BIGINT,
       CASE WHEN l64 >= 9223372036854775808::HUGEINT THEN l64 - 18446744073709551616::HUGEINT ELSE l64 END::BIGINT,
       (-8)::BIGINT >> 1,
       8::BIGINT >> 2,
       CASE WHEN r_neg3 >= 9223372036854775808::HUGEINT THEN r_neg3 - 18446744073709551616::HUGEINT ELSE r_neg3 END::BIGINT,
       round(5.7::DOUBLE)::BIGINT & 3
FROM s
