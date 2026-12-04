-- MID rounds a fractional start and length.
SELECT substr('abc', 5, 2), substr('abc', 2, 100), substr(CAST(12345 AS VARCHAR), 2, 2), substr(NULL::VARCHAR, 1, 1), substr('abc', 1, 0), substr('abcdef', round(2.7)::INT, round(2.2)::INT)
