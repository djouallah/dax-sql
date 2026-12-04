-- Each calculation item x category (Category's blank row too), on [Sales PQ Parallel] (the sales
-- of the quarter before each selected quarter: PARALLELPERIOD -1 QUARTER moves the selected dates'
-- whole quarters back one, kept to the Date table's dates). With no date filtered:
--   Current: every date's quarters back one quarter.
--   PY: SAMEPERIODLASTYEAR first (each date a year back, those in the table), then that.
--   YoY: Current - PY when both are there. YoY %: YoY / PY.
--   YTD and MAT: the last year (DATESYTD of the last date; DATESINPERIOD a year up to it), then that.
WITH ti AS (SELECT * FROM (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)) t(item, ord)),
     cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     dd AS (SELECT "Date" AS d FROM "Date"),
     lastd AS (SELECT max(d) AS d FROM dd),
     -- date sets
     cur_sel AS (SELECT d FROM dd),
     py_sel AS (SELECT DISTINCT (d - INTERVAL 1 YEAR)::DATE AS d FROM cur_sel WHERE (d - INTERVAL 1 YEAR)::DATE IN (SELECT d FROM dd)),
     ytd_sel AS (SELECT dd.d FROM dd, lastd WHERE dd.d BETWEEN make_date(year(lastd.d), 1, 1) AND lastd.d),
     mat_sel AS (SELECT dd.d FROM dd, lastd WHERE dd.d > lastd.d - INTERVAL 1 YEAR AND dd.d <= lastd.d),
     sets AS (SELECT 'cur' AS k, d FROM cur_sel UNION ALL SELECT 'py', d FROM py_sel
              UNION ALL SELECT 'ytd', d FROM ytd_sel UNION ALL SELECT 'mat', d FROM mat_sel),
     -- PARALLELPERIOD -1 QUARTER of each set
     pq AS (SELECT k, (date_trunc('quarter', min(d)) - INTERVAL 3 MONTH)::DATE AS lo,
                      (date_trunc('quarter', max(d)) - INTERVAL 1 DAY)::DATE AS hi FROM sets GROUP BY 1),
     amt AS (SELECT pq.k, sc.CategoryKey, sum(s.Quantity * s."Net Price") AS a
             FROM pq JOIN Sales s ON s."Order Date" BETWEEN pq.lo AND pq.hi AND s."Order Date" IN (SELECT d FROM dd)
             JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) GROUP BY ALL),
     w AS (SELECT cat.Category,
                  max(a) FILTER (WHERE k = 'cur') AS cur, max(a) FILTER (WHERE k = 'py') AS py,
                  max(a) FILTER (WHERE k = 'ytd') AS ytd, max(a) FILTER (WHERE k = 'mat') AS mat
           FROM cat LEFT JOIN amt ON amt.CategoryKey = cat.CategoryKey GROUP BY 1),
     r AS (SELECT ti.item, w.Category,
             CASE ti.item WHEN 'Current' THEN cur WHEN 'PY' THEN py
                          WHEN 'YoY' THEN CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END
                          WHEN 'YoY %' THEN CASE WHEN cur IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (cur - py) / py END
                          WHEN 'YTD' THEN ytd WHEN 'MAT' THEN mat END AS v
           FROM ti CROSS JOIN w)
SELECT * FROM r WHERE v IS NOT NULL
