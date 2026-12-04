-- the IS functions: a blank is no number, no text, no logical; even as 0 (ISEVEN rounds); text "" is text, not blank
SELECT false, true, false, true, false, coalesce(NULL::BIGINT, 0) % 2 = 0, abs(-3) % 2 = 1, round(2.9) % 2 = 0, false
