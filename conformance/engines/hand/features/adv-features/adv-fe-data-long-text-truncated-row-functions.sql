-- the stored text is at most 32 764 characters; FIND is case-sensitive, 0 when not found (4th argument)
WITH e AS (SELECT left("Long Text", 32764) AS t FROM "Edge" WHERE "Id" = 3)
SELECT length(t) AS len,
       substr(t, 32760, 20) AS mid_end,
       CASE WHEN strpos(substr(t, 30000), 'FORTYK') > 0 THEN strpos(substr(t, 30000), 'FORTYK') + 29999 ELSE 0 END AS find_last,
       t = left(repeat('abcdefghij', 4000), 32766) AS exact_rept,
       unicode(right(t, 1)) AS last_code
FROM e
