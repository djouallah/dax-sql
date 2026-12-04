-- in decimal arithmetic: down/up are toward/away from zero, ROUND half away from zero.
SELECT trunc(0.29::DECIMAL(18,6) * 100) / 100, trunc(0.29::DECIMAL(18,6) * 100) / 100,
       ceil(0.55::DECIMAL(18,6) * 100) / 100, trunc(4.35::DECIMAL(18,6) * 100) / 100, ceil(1.1::DECIMAL(18,6) * 10) / 10,
       round(2.675::DECIMAL(18,6), 2), -(trunc(0.29::DECIMAL(18,6) * 100) / 100), -(ceil(0.55::DECIMAL(18,6) * 100) / 100),
       trunc(1.15::DECIMAL(18,6) * 10) / 10, round(1.005::DECIMAL(18,6), 2)
