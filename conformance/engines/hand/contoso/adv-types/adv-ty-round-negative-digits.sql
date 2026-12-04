-- ROUND half away from zero, ROUNDUP away from zero, ROUNDDOWN / TRUNC toward zero, to tens and hundreds
SELECT round(1234.5678, -2),
       sign(-1250) * floor(abs(-1250) / 100 + 0.5) * 100,
       sign(1201) * ceil(abs(1201) / 100) * 100,
       sign(-1299) * floor(abs(-1299) / 100) * 100,
       sign(-1299.9) * floor(abs(-1299.9) / 100) * 100,
       sign(5) * floor(abs(5) / 10 + 0.5) * 10,
       sign(-15) * floor(abs(-15) / 10 + 0.5) * 10,
       sign(-1201) * ceil(abs(-1201) / 100) * 100
