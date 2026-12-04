-- x / 0 (and 0 / 0) is an error to ISERROR, yet an infinity compared; DIVIDE is blank (or the alternate)
-- for a zero or blank denominator, blank for a blank numerator; BLANK() / x is blank.
WITH v AS (SELECT CAST('Infinity' AS DOUBLE) AS inf)
SELECT true, inf > 1E308, CAST(NULL AS DOUBLE), true, 7, -inf < -1E308, CAST(NULL AS INTEGER), CAST(NULL AS DOUBLE), CAST(0 AS DOUBLE), CAST(NULL AS DOUBLE), true, true FROM v
