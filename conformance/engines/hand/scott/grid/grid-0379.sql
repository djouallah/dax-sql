SELECT hisal, count(*) FROM salgrade WHERE NOT (coalesce(hisal, 0) = 1200) GROUP BY hisal
