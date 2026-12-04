-- YEAR(BLANK()) is blank; DATEDIFF in weeks counts the week starts (Sundays) crossed.
WITH w(d1, d2) AS (SELECT DATE '2024-03-02', DATE '2024-03-03')
SELECT 100000::BIGINT * 100000, 2147483647::BIGINT + 1, length(12345::VARCHAR), left(12345::VARCHAR, 2),
       year(NULL::DATE),
       ((d2 - dayofweek(d2)::INTEGER) - (d1 - dayofweek(d1)::INTEGER)) // 7,
       1E300::DOUBLE
FROM w
