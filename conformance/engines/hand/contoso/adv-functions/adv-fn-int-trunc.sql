-- INT rounds down, TRUNC toward zero (to digits); a blank: blank
SELECT floor(-1.5), trunc(-1.5),
  trunc(1.2399 * 100) / 100,
  trunc(1299 / 100) * 100,
  floor(1E+15 + 0.5),
  floor(NULL::DOUBLE)
