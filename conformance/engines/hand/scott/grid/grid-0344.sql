SELECT pname, count(*) FROM pet GROUP BY ROLLUP (pname) ORDER BY GROUPING(pname), pname
