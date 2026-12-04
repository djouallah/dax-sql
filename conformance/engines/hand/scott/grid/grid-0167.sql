SELECT loc, count(*) FROM dept WHERE dname IS NOT NULL AND loc IN ('NEW YORK', 'BOSTON') GROUP BY loc
