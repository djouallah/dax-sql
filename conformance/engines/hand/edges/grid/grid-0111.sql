-- one row: SUM(Target) over rows whose Target <> 842.2458 (a blank Target is 0)
SELECT SUM(t.Target) AS v FROM Target AS t WHERE COALESCE(t.Target, 0) <> 842.2458
