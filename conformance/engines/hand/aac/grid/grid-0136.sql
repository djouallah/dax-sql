-- b: Registered MW of the DUIDs the class's curtailment rows reach (each DUID once)
WITH f AS (SELECT d.Classification, sum(c.curtailed_mwh) AS a FROM fct_curtailment c JOIN dim_duid d ON d.DUID = c.DUID GROUP BY d.Classification),
     b AS (SELECT Classification, sum(RegCapMW) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_curtailment) GROUP BY Classification)
SELECT f.Classification, f.a, b.b FROM f JOIN b ON b.Classification IS NOT DISTINCT FROM f.Classification
