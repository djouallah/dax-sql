-- per weekend value (the blank row has no sale and no target). The test: MAX(AVERAGE target,
-- [Quantity Or Zero]) over SUM of the unit prices of the weekday sales (TREATAS replaces the weekend
-- filter); > 0: MIN quantity; else the nested IF needs one format, never (StoreProfile is not
-- filtered by Sales): blank. TOPN(1) by m0 ASC (ties kept).
WITH s AS (SELECT d.Weekend, s.* FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
t AS (SELECT d.Weekend, t.* FROM Target t JOIN "Date" d ON d."Date" = t."Date"),
w AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
den AS (SELECT sum("Unit Price") AS d FROM s WHERE Weekend = false),
v AS (
  SELECT w.Weekend,
    greatest(coalesce((SELECT avg(Target) FROM t WHERE t.Weekend IS NOT DISTINCT FROM w.Weekend), 0),
             coalesce((SELECT sum(Quantity) FROM s WHERE s.Weekend IS NOT DISTINCT FROM w.Weekend), 0)) AS num,
    (SELECT min(Quantity) FROM s WHERE s.Weekend IS NOT DISTINCT FROM w.Weekend) AS minq
  FROM w
), r AS (
  SELECT v.Weekend,
    CASE WHEN coalesce(CASE WHEN den.d IS NOT NULL AND den.d <> 0 THEN v.num / den.d END, 0) > 0 THEN v.minq
      END AS m0  -- else: StoreProfile is not reached by Sales, HASONEVALUE(Format) is false: blank
  FROM v, den
)
SELECT Weekend, m0 FROM r WHERE m0 IS NOT NULL
QUALIFY rank() OVER (ORDER BY m0 ASC) <= 1
