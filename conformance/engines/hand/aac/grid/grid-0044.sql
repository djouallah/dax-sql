-- Storage MWh / Registered MW (a zero denominator made blank); a blank numerator gives blank.
SELECT FuelSourceDescriptor,
  CASE WHEN sum(StorageMWh) IS NULL THEN NULL
       WHEN nullif(sum(RegCapMW), 0) IS NULL THEN CASE WHEN sum(StorageMWh) > 0 THEN 'Infinity'::DOUBLE WHEN sum(StorageMWh) < 0 THEN '-Infinity'::DOUBLE END
       ELSE sum(StorageMWh)::DOUBLE / sum(RegCapMW) END
FROM dim_duid GROUP BY FuelSourceDescriptor
