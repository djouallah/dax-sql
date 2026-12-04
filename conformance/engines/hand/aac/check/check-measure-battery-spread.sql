-- Per day of the newest week fct_summary holds (VAR newest, evaluated with no filter). Measures
-- that read the daily tables (no 5-minute column filtered) take the daily rows up to the newest whole
-- day and the 5-minute rows after it; DAX BLANK arithmetic (BLANK + x = x, BLANK * x = BLANK), and
-- fixed decimal results (AVERAGE of a decimal column, decimal / integer) kept to 4 places.
WITH p AS (SELECT (SELECT max(date) FROM fct_summary)::DATE AS newest,
                  (SELECT max(date) FROM fct_summary_daily)::DATE AS last,
                  (SELECT max(date) FROM fct_region_daily)::DATE AS lastr),
cal AS (SELECT date::DATE AS d FROM dim_calendar),
s5 AS (SELECT s.date::DATE AS d,
         sum(greatest(s.mw, 0))::DOUBLE AS g, sum(least(s.mw, 0))::DOUBLE AS c,
         sum(greatest(s.mw, 0) * s.price)::DOUBLE AS rev, sum(least(s.mw, 0) * s.price)::DOUBLE AS cprice,
         sum((greatest(s.mw, 0) * u.CO2eFactor)::DECIMAL(18,4)) AS em,
         sum(greatest(s.mw, 0)) FILTER (WHERE u.RegCapMW > 0)::DOUBLE AS g_rc,
         sum(greatest(s.mw, 0)) FILTER (WHERE u.CO2eFactor IS NOT NULL)::DOUBLE AS g_co2,
         sum(greatest(s.mw, 0)) FILTER (WHERE u.FuelSourceDescriptor = 'Rooftop solar')::DOUBLE AS g_roof,
         avg(s.mw)::DECIMAL(18,4) AS avg_mw, count(DISTINCT s.date) AS ndays
       FROM fct_summary s LEFT JOIN dim_duid u ON u.DUID = s.DUID GROUP BY 1),
sd AS (SELECT s.date::DATE AS d, sum(s.output_mwh) AS o, sum(s.charging_mwh) AS ch, sum(s.revenue) AS rev,
         sum(s.output_mwh * u.CO2eFactor) AS em,
         sum(s.output_mwh) FILTER (WHERE u.RegCapMW > 0) AS o_rc,
         sum(s.output_mwh) FILTER (WHERE u.CO2eFactor IS NOT NULL) AS o_co2,
         sum(s.output_mwh) FILTER (WHERE u.FuelSourceDescriptor = 'Rooftop solar') AS o_roof,
         avg(s.output_mwh) AS avg_out
       FROM fct_summary_daily s LEFT JOIN dim_duid u ON u.DUID = s.DUID GROUP BY 1),
units AS (SELECT DISTINCT date::DATE AS d, DUID FROM fct_summary_daily
          UNION SELECT DISTINCT s.date::DATE, s.DUID FROM fct_summary s, p WHERE s.date::DATE > p.last),
cap AS (SELECT n.d, sum(u.RegCapMW) AS cap FROM units n LEFT JOIN dim_duid u ON u.DUID = n.DUID GROUP BY 1),
rd AS (SELECT date::DATE AS d, sum(price) AS sp, count(price) AS cp, sum(demand) AS sdm, count(DISTINCT date) AS nd
       FROM fct_region_daily GROUP BY 1),
r5 AS (SELECT date::DATE AS d, sum(price) AS sp, count(price) AS cp, sum(demand) AS sdm, count(demand) AS cdm,
         count(*) AS n, count(DISTINCT time) AS slots FROM fct_region GROUP BY 1),
cu AS (SELECT date::DATE AS d, sum(curtailed_mwh) AS cur, sum(available_mwh) AS av FROM fct_curtailment GROUP BY 1),
ic AS (SELECT date::DATE AS d, avg(mw)::DECIMAL(18,4) AS flow FROM fct_interconnector GROUP BY 1),
m0 AS (SELECT cal.d,
    CASE WHEN (sd.o) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.g / 12 END) IS NULL THEN NULL ELSE coalesce(sd.o, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.g / 12 END, 0) END AS gen,
    CASE WHEN (sd.o_rc) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.g_rc / 12 END) IS NULL THEN NULL ELSE coalesce(sd.o_rc, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.g_rc / 12 END, 0) END AS gen_rc,
    CASE WHEN (sd.o_co2) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.g_co2 / 12 END) IS NULL THEN NULL ELSE coalesce(sd.o_co2, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.g_co2 / 12 END, 0) END AS gen_co2,
    CASE WHEN (sd.o_roof) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.g_roof / 12 END) IS NULL THEN NULL ELSE coalesce(sd.o_roof, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.g_roof / 12 END, 0) END AS gen_roof,
    CASE WHEN (sd.ch) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.c / 12 END) IS NULL THEN NULL ELSE coalesce(sd.ch, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.c / 12 END, 0) END AS chg,
    CASE WHEN (sd.rev) IS NULL AND (CASE WHEN cal.d > p.last THEN s5.rev / 12 END) IS NULL THEN NULL ELSE coalesce(sd.rev, 0) + coalesce(CASE WHEN cal.d > p.last THEN s5.rev / 12 END, 0) END AS rev,
    CASE WHEN (sd.em) IS NULL AND (CASE WHEN cal.d > p.last THEN (s5.em / 12)::DECIMAL(18,4) END) IS NULL THEN NULL ELSE coalesce(sd.em, 0) + coalesce(CASE WHEN cal.d > p.last THEN (s5.em / 12)::DECIMAL(18,4) END, 0) END AS em,
    CASE WHEN (24 * rd.nd) IS NULL AND (CASE WHEN cal.d > p.lastr THEN r5.slots / 12.0 END) IS NULL THEN NULL ELSE coalesce(24 * rd.nd, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN r5.slots / 12.0 END, 0) END AS hours,
    CASE WHEN (24 * rd.sdm) IS NULL AND (CASE WHEN cal.d > p.lastr THEN (r5.sdm / 12)::DECIMAL(18,4) END) IS NULL THEN NULL ELSE coalesce(24 * rd.sdm, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN (r5.sdm / 12)::DECIMAL(18,4) END, 0) END AS dem_mwh,
    (CASE WHEN (CASE WHEN (288 * rd.cp) IS NULL AND (CASE WHEN cal.d > p.lastr THEN r5.cp END) IS NULL THEN NULL ELSE coalesce(288 * rd.cp, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN r5.cp END, 0) END) IS NULL OR (CASE WHEN (288 * rd.cp) IS NULL AND (CASE WHEN cal.d > p.lastr THEN r5.cp END) IS NULL THEN NULL ELSE coalesce(288 * rd.cp, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN r5.cp END, 0) END) = 0 THEN NULL ELSE (CASE WHEN (288 * rd.sp) IS NULL AND (CASE WHEN cal.d > p.lastr THEN r5.sp END) IS NULL THEN NULL ELSE coalesce(288 * rd.sp, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN r5.sp END, 0) END)::DOUBLE / (CASE WHEN (288 * rd.cp) IS NULL AND (CASE WHEN cal.d > p.lastr THEN r5.cp END) IS NULL THEN NULL ELSE coalesce(288 * rd.cp, 0) + coalesce(CASE WHEN cal.d > p.lastr THEN r5.cp END, 0) END) END)::DECIMAL(18,4) AS avg_price,
    CASE WHEN coalesce(r5.cdm, 0) = coalesce(r5.n, 0) THEN r5.sdm END AS dem_mw,
    s5.g AS gen_mw, s5.c AS chg_mw, s5.g_roof AS gen_mw_roof, s5.cprice, s5.avg_mw, s5.ndays,
    sd.avg_out, cap.cap, cu.cur, cu.av, ic.flow
  FROM cal CROSS JOIN p LEFT JOIN s5 ON s5.d = cal.d LEFT JOIN sd ON sd.d = cal.d LEFT JOIN rd ON rd.d = cal.d
    LEFT JOIN r5 ON r5.d = cal.d LEFT JOIN cap ON cap.d = cal.d LEFT JOIN cu ON cu.d = cal.d LEFT JOIN ic ON ic.d = cal.d),
m AS (SELECT *,
    CASE WHEN (hours) IS NULL OR (hours) = 0 THEN NULL ELSE (gen)::DOUBLE / (hours) END AS avg_gen_mw,
    CASE WHEN (gen_co2) IS NULL OR (gen_co2) = 0 THEN NULL ELSE (em)::DOUBLE / (gen_co2) END AS em_int
  FROM m0)
SELECT x.d, x.v FROM (SELECT m.d, CASE WHEN (CASE WHEN (m.gen) IS NULL OR (m.gen) = 0 THEN NULL ELSE (m.rev)::DOUBLE / (m.gen) END) IS NOT NULL AND (CASE WHEN (m.chg_mw) IS NULL OR (m.chg_mw) = 0 THEN NULL ELSE (m.cprice)::DOUBLE / (m.chg_mw) END) IS NOT NULL THEN (CASE WHEN (m.gen) IS NULL OR (m.gen) = 0 THEN NULL ELSE (m.rev)::DOUBLE / (m.gen) END) - (CASE WHEN (m.chg_mw) IS NULL OR (m.chg_mw) = 0 THEN NULL ELSE (m.cprice)::DOUBLE / (m.chg_mw) END) END AS v FROM m ) x, p
WHERE x.d > p.newest - 7 AND x.d <= p.newest AND x.v IS NOT NULL ORDER BY x.d
