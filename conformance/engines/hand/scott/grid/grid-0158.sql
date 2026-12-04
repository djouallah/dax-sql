-- pets whose owner is an emp row (the blank owner row is filtered out)
SELECT sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno
