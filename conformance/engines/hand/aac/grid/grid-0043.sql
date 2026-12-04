-- BLANK * 2 = BLANK, BLANK + 1 = 1, COALESCE(BLANK, 0) = 0 (every group has rows).
SELECT FuelSourceDescriptor, sum(RegCapMW) * 2, coalesce(sum(RegCapMW), 0) + 1, coalesce(sum(RegCapMW), 0)
FROM dim_duid GROUP BY FuelSourceDescriptor
