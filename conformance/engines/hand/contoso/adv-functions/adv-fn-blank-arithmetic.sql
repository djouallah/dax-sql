-- BLANK in + and - is 0; BLANK * x, -BLANK, BLANK / x, BLANK ^ x and BLANK + BLANK stay blank;
-- BLANK + a date is the date.
SELECT coalesce(NULL::BIGINT, 0) + 1,
       (NULL::BIGINT * 1) IS NULL,
       5 - coalesce(NULL::BIGINT, 0),
       (-NULL::BIGINT) IS NULL,
       (NULL::DOUBLE / 1) IS NULL,
       DATE '2024-01-01' + coalesce(NULL::INTEGER, 0),
       (NULL::DOUBLE ^ 2) IS NULL,
       (NULL::BIGINT + NULL::BIGINT) IS NULL
