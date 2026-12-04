-- Text functions of a blank give a blank; & of blanks is blank but a blank & '' is ''; a blank
-- equals '' with = and EXACT; FIND with a default of -1 does not find 'a' in a blank (as '').
WITH b AS (SELECT NULL::VARCHAR AS t)
SELECT length(t), left(t, 2), upper(t), trim(t),
       CASE WHEN t IS NULL AND t IS NULL THEN NULL ELSE coalesce(t, '') || coalesce(t, '') END,
       CASE WHEN t IS NULL AND t IS NULL THEN NULL ELSE coalesce(t, '') || coalesce(t, '') END,
       repeat(t, 3), replace(t, 'a', 'b'), '' IS NULL, coalesce(t, '') = '', length(''),
       (CASE WHEN t IS NULL AND '' IS NULL THEN NULL ELSE coalesce(t, '') || '' END) IS NULL,
       substr(t, 1, 2), CASE WHEN strpos(coalesce(t, ''), 'a') = 0 THEN -1 ELSE strpos(coalesce(t, ''), 'a') END,
       coalesce(t, '') = ''
FROM b
