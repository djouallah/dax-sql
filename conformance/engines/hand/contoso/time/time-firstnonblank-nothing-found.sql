-- Every value blank: empty tables, so COUNTROWS is blank and so is the sum under an empty filter.
SELECT CAST(NULL AS BIGINT), CAST(NULL AS BIGINT), CAST(NULL AS DECIMAL(18,4))
