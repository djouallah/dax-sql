SELECT comm, sum(sal) FROM emp
WHERE hiredate >= DATE '1980-12-17' AND hiredate <= DATE '1981-02-04' AND sal = 1600
GROUP BY comm
