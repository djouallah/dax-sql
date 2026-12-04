SELECT year(hiredate) AS hire_year, COUNT(*) AS emp_count, SUM(sal) AS sum_sal FROM emp GROUP BY 1 ORDER BY 1
