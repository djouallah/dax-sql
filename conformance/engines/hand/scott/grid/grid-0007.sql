-- IN is strict: a blank comm is not in {300, 1400}
SELECT comm, sum(sal) FROM emp
WHERE coalesce(ename, '') <> 'KING' OR (comm IS NOT NULL AND comm IN (300, 1400))
GROUP BY comm
