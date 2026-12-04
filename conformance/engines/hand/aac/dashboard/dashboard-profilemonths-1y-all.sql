-- The first and last month dim_month holds in the range.
SELECT min(month) AS first, max(month) AS last FROM dim_month
WHERE month BETWEEN DATE '2025-08-01' AND DATE '2026-08-11'
