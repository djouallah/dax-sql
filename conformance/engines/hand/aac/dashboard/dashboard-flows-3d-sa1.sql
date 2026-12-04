-- Per fct_interconnector interconnector, date, time, mw, export_limit and import_limit of the
-- range: The links from or to SA1 only. _flow = SUM(mw); [Flow utilisation] = when _flow is not blank, the limit
-- (SUM(export_limit) when _flow >= 0, else -SUM(import_limit)) > 0 ? DIVIDE(100 * ABS(_flow), limit) : 0;
-- [No flow] = when _flow is not blank, 1 if ABS(_flow) < 1 and SUM(export) - SUM(import) < 5
-- (blank as 0), else 0. Rows with a blank flow have both blank and are dropped.
WITH g AS (
  SELECT f.interconnector, f.date, f.time, f.mw, f.export_limit, f.import_limit,
         sum(f.mw) AS flow, sum(f.export_limit) AS ex, sum(f.import_limit) AS im
  FROM fct_interconnector f JOIN dim_interconnector d ON d.interconnector = f.interconnector
  WHERE f.date >= DATE '2026-08-09' AND f.date <= DATE '2026-08-11' AND (d.from_region = 'SA1' OR d.to_region = 'SA1')
  GROUP BY f.interconnector, f.date, f.time, f.mw, f.export_limit, f.import_limit),
l AS (
  SELECT *, CASE WHEN flow >= 0 THEN ex ELSE -im END AS lim FROM g)
SELECT interconnector, date, time, mw, export_limit, import_limit,
       CASE WHEN coalesce(lim, 0) > 0 THEN 100 * CAST(abs(flow) AS DOUBLE) / CAST(lim AS DOUBLE) ELSE 0 END,
       CASE WHEN abs(flow) < 1 AND coalesce(ex, 0) - coalesce(im, 0) < 5 THEN 1 ELSE 0 END
FROM l
WHERE flow IS NOT NULL
-- Power BI sorts text with a word sort: case ignored, hyphens ignored at first.
ORDER BY date, time, lower(replace(interconnector, '-', '')), interconnector, mw, export_limit, import_limit
