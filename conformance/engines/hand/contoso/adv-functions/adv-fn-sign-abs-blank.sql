SELECT sign(NULL::DOUBLE), abs(NULL::DOUBLE), abs(NULL::DOUBLE) IS NULL, sign(-1e-300), abs(round(-1.23456, 4)::DECIMAL(19,4))
