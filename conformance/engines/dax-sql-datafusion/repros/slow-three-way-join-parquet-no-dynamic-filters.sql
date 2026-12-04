-- apache/datafusion#28034
-- scott/ossie/ossie-b7: past its time on the suite runner (DataFusion 56, in execution), yet 19 ms as slow-three-way-join.sql (integers, in memory).
-- Here the model's types read from Parquet, as the runner reads them (DataFusion only: DuckDB has no CREATE EXTERNAL TABLE).
-- Dynamic filter pushdown off: if this answers, the hang is the join's dynamic filters into the Parquet scans.
SET datafusion.optimizer.enable_dynamic_filter_pushdown = false;
COPY (SELECT CAST(empno AS BIGINT) AS empno, CAST(sal AS DECIMAL(18,4)) AS sal, CAST(deptno AS BIGINT) AS deptno FROM (VALUES
  (7369, 800, 20),
  (7499, 1600, 30),
  (7521, 1250, 30),
  (7566, 2975, 20),
  (7654, 1250, 30),
  (7698, 2850, 30),
  (7782, 2450, 10),
  (7788, 3000, 20),
  (7839, 5000, 10),
  (7844, 1500, 30),
  (7876, 1100, 20),
  (7900, 950, 30),
  (7902, 3000, 20),
  (7934, 1300, 10)) AS v(empno, sal, deptno)) TO '/tmp/b7n_emp.parquet' STORED AS PARQUET;
COPY (SELECT CAST(deptno AS BIGINT) AS deptno FROM (VALUES
  (10),
  (20),
  (30),
  (40)) AS v(deptno)) TO '/tmp/b7n_dept.parquet' STORED AS PARQUET;
COPY (SELECT CAST(grade AS BIGINT) AS grade, CAST(losal AS BIGINT) AS losal, CAST(hisal AS BIGINT) AS hisal FROM (VALUES
  (1, 700, 1200),
  (2, 1201, 1400),
  (3, 1401, 2000),
  (4, 2001, 3000),
  (5, 3001, 9999)) AS v(grade, losal, hisal)) TO '/tmp/b7n_salgrade.parquet' STORED AS PARQUET;
CREATE EXTERNAL TABLE "emp" STORED AS PARQUET LOCATION '/tmp/b7n_emp.parquet';
CREATE EXTERNAL TABLE "dept" STORED AS PARQUET LOCATION '/tmp/b7n_dept.parquet';
CREATE EXTERNAL TABLE "salgrade" STORED AS PARQUET LOCATION '/tmp/b7n_salgrade.parquet';
WITH v1 AS (SELECT t2."empno" AS _c1, t2."sal" AS _c2, t2."deptno" AS _c3 FROM "emp" AS t2),
w7 AS (SELECT _c1 AS _c8, _c2 AS _c4, _c3 AS _c6 FROM v1),
w13 AS (SELECT _c3 AS _c10 FROM v1),
w11 AS (SELECT DISTINCT _c10 AS _c7 FROM w13 AS s12),
w15 AS (SELECT t16."deptno" AS _c9 FROM "dept" AS t16),
w9 AS (SELECT * FROM w11 AS l10 JOIN w15 AS r14 ON (COALESCE(_c7, 0) = COALESCE(_c9, 0))),
w5 AS (SELECT * FROM w7 AS l6 JOIN w9 AS r8 ON (_c6 IS NOT DISTINCT FROM _c7)),
w22 AS (SELECT t23."sal" AS _c13 FROM "emp" AS t23),
w20 AS (SELECT DISTINCT _c13 AS _c5 FROM w22 AS s21),
w25 AS (SELECT t26."grade" AS _c14, t26."losal" AS _c11, t26."hisal" AS _c12 FROM "salgrade" AS t26),
w18 AS (SELECT * FROM w20 AS l19 JOIN w25 AS r24 ON ((COALESCE(_c5, 0) >= COALESCE(_c11, 0)) AND (COALESCE(_c5, 0) <= COALESCE(_c12, 0)))),
v3 AS (SELECT * FROM w5 AS l4 JOIN w18 AS r17 ON (_c4 IS NOT DISTINCT FROM _c5)),
w29 AS (SELECT _c14 AS _c15 FROM v3),
v27 AS (SELECT DISTINCT _c15 AS _c16 FROM w29 AS s28),
w32 AS (SELECT _c16 AS _c17 FROM v27),
v30 AS (SELECT DISTINCT * FROM w32 AS s31),
w37 AS (SELECT _c16 AS _c22 FROM v27),
w43 AS (SELECT t44."empno" AS _c32, t44."sal" AS _c30 FROM "emp" AS t44),
w48 AS (SELECT _c17 AS _c33 FROM v30),
w52 AS (SELECT _c8 AS _c34, _c14 AS _c35 FROM v3),
w50 AS (SELECT * FROM w52 AS s51 WHERE (NOT (_c34 IS NULL))),
w46 AS (SELECT DISTINCT _c33 AS _c29, _c34 AS _c31 FROM w48 AS l47 JOIN w50 AS r49 ON (_c33 IS NOT DISTINCT FROM _c35)),
w41 AS (SELECT _c29 AS _c27, COUNT(*) AS _c28, SUM(_c30) AS _c24 FROM w43 AS l42 JOIN w46 AS r45 ON (_c31 = _c32) GROUP BY _c29),
w39 AS (SELECT _c27 AS _c27, NULLIF(_c28, 0) AS _c23, _c24 AS _c24 FROM w41 AS s40),
w35 AS (SELECT * FROM w37 AS l36 LEFT JOIN w39 AS r38 ON (_c27 IS NOT DISTINCT FROM _c22)),
w58 AS (SELECT t59."deptno" AS _c39 FROM "dept" AS t59),
w63 AS (SELECT _c17 AS _c40 FROM v30),
w67 AS (SELECT _c9 AS _c41, _c14 AS _c42 FROM v3),
w65 AS (SELECT * FROM w67 AS s66 WHERE (NOT (_c41 IS NULL))),
w61 AS (SELECT DISTINCT _c40 AS _c37, _c41 AS _c38 FROM w63 AS l62 JOIN w65 AS r64 ON (_c40 IS NOT DISTINCT FROM _c42)),
w56 AS (SELECT _c37 AS _c26, COUNT(*) AS _c36 FROM w58 AS l57 JOIN w61 AS r60 ON (_c38 = _c39) GROUP BY _c37),
w54 AS (SELECT _c26 AS _c26, NULLIF(_c36, 0) AS _c25 FROM w56 AS s55)
SELECT CAST(_c18 AS BIGINT) AS "salgrade[grade]", CAST(_c19 AS BIGINT) AS "[emp_count]", CAST(_c20 AS DOUBLE) AS "[sum_sal]", CAST(_c21 AS BIGINT) AS "[dept_count]" FROM (SELECT _c22 AS _c18, COALESCE(_c23, 0) AS _c19, _c24 AS _c20, COALESCE(_c25, 0) AS _c21 FROM w35 AS l34 LEFT JOIN w54 AS r53 ON (_c26 IS NOT DISTINCT FROM _c22)) AS q33 ORDER BY _c18 ASC NULLS FIRST, _c19 ASC NULLS FIRST, _c20 ASC NULLS FIRST, _c21 ASC NULLS FIRST;
