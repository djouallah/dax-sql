SELECT (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE count(*) END FROM Product WHERE coalesce(Price, 0) >= 800)
