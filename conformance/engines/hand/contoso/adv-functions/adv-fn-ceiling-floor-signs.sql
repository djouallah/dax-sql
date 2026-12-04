-- CEILING/FLOOR: a negative number with a negative significance rounds on its magnitude; with a
-- positive one, toward +inf (CEILING) or -inf (FLOOR); a zero significance gives 0; a positive
-- number with a negative significance is an error. ISO.CEILING uses the significance's magnitude
-- and always rounds toward +inf.
SELECT ceil(-2.5 / 2) * 2,
       -ceil(2.5 / 2) * 2,
       floor(-2.5 / 2) * 2,
       -floor(2.5 / 2) * 2,
       round(ceil(round(4.42 / 0.05, 9)) * 0.05, 9),
       0,
       ceil(-4.3 / 1) * 1,
       ceil(4.3 / abs(-2)) * abs(-2),
       -999
