-- DATEDIFF with a blank start or end is blank.
SELECT date_diff('year', CAST(NULL AS DATE), DATE '2024-01-01'), date_diff('day', DATE '2024-01-01', CAST(NULL AS DATE)),
       date_diff('day', CAST(NULL AS DATE), CAST(NULL AS DATE)) IS NULL
