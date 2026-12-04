-- A blank compared: with = (and <, >, <>) it takes the other side's type's empty value (0, '',
-- FALSE, the date of serial 0, 1899-12-30); with == it equals only a blank.
WITH b AS (SELECT NULL::DOUBLE AS n, NULL::VARCHAR AS t, NULL::BOOLEAN AS bo, NULL::DATE AS d)
SELECT coalesce(n, 0) < 1, coalesce(n, 0) > -1, coalesce(t, '') = '', t IS NOT DISTINCT FROM '',
       coalesce(bo, false) = false, bo IS NOT DISTINCT FROM false, coalesce(t, '') < 'a', coalesce(n, 0) <> 0,
       coalesce(n, 0) >= 0, coalesce(d, DATE '1899-12-30') = DATE '1899-12-30',
       coalesce(d, DATE '1899-12-30') < DATE '1900-01-01', coalesce(n, 0) <= coalesce(n, 0)
FROM b
