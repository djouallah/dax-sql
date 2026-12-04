WITH e AS (SELECT left("Long Text", 32764) AS t FROM "Edge" WHERE "Id" = 6)
SELECT length(lower(t)) AS lower_len,
       chr(unicode(t)) AS unichar,
       strpos(t, 'ü') AS find_u,
       length(t) - length(replace(t, 'Å', '')) AS count_a,
       left(lower(t), 8) AS lower_head
FROM e
