-- pets whose owner is an emp (the blank emp row of unmatched keys filtered out), by the owner's comm
SELECT e.comm, count(*) FROM pet p JOIN emp e ON e.empno = p.empno GROUP BY e.comm
