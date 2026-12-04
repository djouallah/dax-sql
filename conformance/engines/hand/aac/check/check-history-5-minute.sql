-- A filter on fct_summary[date] (TREATAS) makes [Generation MWh] read the 5-minute rows only:
-- SUM(MAX(mw, 0)) / 12 by year and fuel.
SELECT c.year, u.FuelSourceDescriptor, sum(greatest(s.mw, 0))::DOUBLE / 12 AS mwh
FROM fct_summary s LEFT JOIN dim_calendar c ON c.date = s.date::DATE LEFT JOIN dim_duid u ON u.DUID = s.DUID
GROUP BY 1, 2
