-- ROUND of decimals half away from zero, on the decimal digits; a fractional digits argument rounds
SELECT round(-2.5, 0), round(-0.5, 0), round(0.5, 0), round(-1.45, 1), round(1.45, 1),
       round(2.345, 2), round(-2.345, 2), round(0.285, 2), round(2.567, CAST(round(1.9) AS INTEGER))
