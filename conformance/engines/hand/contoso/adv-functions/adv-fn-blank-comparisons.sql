-- = and the comparison operators treat BLANK as 0 / '' / FALSE; == is strict (BLANK only equals BLANK).
SELECT coalesce(NULL::INTEGER, 0) = 0,
       NULL::INTEGER IS NOT DISTINCT FROM 0,
       coalesce(NULL::VARCHAR, '') = '',
       NULL::VARCHAR IS NOT DISTINCT FROM '',
       coalesce(NULL::INTEGER, 0) < 1,
       coalesce(NULL::INTEGER, 0) < -1,
       coalesce(NULL::INTEGER, 0) > -1,
       coalesce(NULL::INTEGER, 0) <> 0,
       coalesce(NULL::BOOLEAN, false) = false
