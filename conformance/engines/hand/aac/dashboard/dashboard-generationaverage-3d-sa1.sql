-- fct_summary's and fct_region's dates are filtered: 5-minute rows.
-- dim_duid and dim_region filter each other: [Hours] counts the regions of the kept units.
WITH du AS (SELECT DUID, Region FROM dim_duid WHERE Region IN (SELECT Region FROM dim_region WHERE Region = 'SA1')),
     gen AS (SELECT sum(greatest(mw, 0))::DOUBLE / 12 AS mwh FROM fct_summary
             WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND TRUE AND DUID IN (SELECT DUID FROM du)),
     h AS (SELECT count(DISTINCT (date, time)) / 12 AS hours FROM fct_region
           WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND REGIONID IN (SELECT Region FROM du))
SELECT gen.mwh / nullif(h.hours, 0) AS avg FROM gen, h
