SELECT loc, count(*) FROM dept WHERE coalesce(loc, '') = 'BOSTON' OR coalesce(loc, '') <> 'DALLAS' GROUP BY loc
