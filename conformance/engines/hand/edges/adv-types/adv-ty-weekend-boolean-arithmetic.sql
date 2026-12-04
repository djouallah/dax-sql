SELECT
  sum(CAST(coalesce(Weekend, false) AS INTEGER)),
  NULLIF(count(*) FILTER (WHERE coalesce(Weekend, false) = true), 0),
  NULLIF(count(*) FILTER (WHERE coalesce(Weekend, false) <> (isodow("Date") > 5)), 0),
  max(CAST(Weekend AS INTEGER) * 2)
FROM "Date"
