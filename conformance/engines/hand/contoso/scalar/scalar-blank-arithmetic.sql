-- BLANK + 1 = 1, BLANK * 2 = BLANK, BLANK = 0 true, BLANK = BLANK true, BLANK == 0 false, BLANK in & is ''.
WITH b(v) AS (SELECT NULL::BIGINT)
SELECT coalesce(v, 0) + 1, v * 2, CASE WHEN coalesce(v, 0) = 0 THEN 'yes' ELSE 'no' END,
       coalesce(v, 0) = coalesce(v, 0), v IS NOT NULL AND v = 0, 'x' || coalesce(v::VARCHAR, '') || '1'
FROM b
