SELECT o.empno,
  (SELECT count(a.comm) FROM emp a WHERE a.mgr = o.empno),
  (SELECT count(*) FROM pet b WHERE b.empno = o.empno)
FROM emp o
