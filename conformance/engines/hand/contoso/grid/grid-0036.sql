SELECT (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE count(*) END FROM Product WHERE NOT (coalesce(Color, '') = 'Red'))
