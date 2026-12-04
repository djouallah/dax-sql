-- CONVERT of a number to INTEGER rounds half away from zero.
SELECT round(12.5)::BIGINT, round(13.5)::BIGINT, round(12.7)::BIGINT, round(-12.5)::BIGINT
