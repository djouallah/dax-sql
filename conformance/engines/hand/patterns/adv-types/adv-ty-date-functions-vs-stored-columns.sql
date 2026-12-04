-- WEEKDAY (Sunday = 1), ISO week, DAY, QUARTER and ISO year (the year of the week's Thursday) of
-- every date against the stored columns; COUNTROWS of no rows is blank.
SELECT nullif(count(*) FILTER (WHERE dayofweek("Date") + 1 <> Weekday), 0),
       nullif(count(*) FILTER (WHERE isodow("Date") IS NULL OR week("Date") <> "ISO Week"), 0),
       nullif(count(*) FILTER (WHERE day("Date") <> Day), 0),
       nullif(count(*) FILTER (WHERE quarter("Date") <> Quarter), 0),
       nullif(count(*) FILTER (WHERE year("Date" - (isodow("Date") - 1)::INT + 3) <> "ISO Year"), 0)
FROM "Date"
