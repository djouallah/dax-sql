SELECT comm, sum(sal) FROM emp
WHERE coalesce(job, '') <> 'ANALYST' OR coalesce(comm, 0) <> 0
GROUP BY comm
