SELECT hisal, count(*) FROM salgrade WHERE losal < 1401 OR grade IN (3, 1) GROUP BY hisal
