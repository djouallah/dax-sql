-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 68)
SELECT dim_month.month, dim_calendar.date, SUM(fct_summary_daily.mwh) AS a1
FROM model
GROUP BY ALL
