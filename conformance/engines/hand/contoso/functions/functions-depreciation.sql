-- SLN(cost, salvage, life) = (cost - salvage) / life.
-- SYD(cost, salvage, life, per) = (cost - salvage) * (life - per + 1) * 2 / (life * (life + 1)).
-- DB(cost, salvage, life, period 1, month): rate = ROUND(1 - (salvage / cost) ^ (1 / life), 3), the
--   first period's depreciation cost * rate * month / 12.
-- DDB(cost, salvage, life, per, factor): the book value before per is cost * (1 - factor / life) ^ (per - 1);
--   depreciation is that times factor / life, at most the book value less salvage.
-- VDB(cost, salvage, life, 0, 1, factor): the first period's declining balance depreciation, or the
--   straight line one of (cost - salvage) / life when that is more.
WITH db AS (SELECT round(1 - pow(100000 / 1000000, 1 / 6), 3) AS rate),
ddb AS (SELECT 2400 * pow(1 - 2 / 10, 1 - 1) AS book),
vdb AS (SELECT least(2400 * 2 / 10, 2400 - 300) AS dd, (2400 - 300) / 10 AS sl)
SELECT (30000 - 7500) / 10, (30000 - 7500) * (10 - 1 + 1) * 2 / (10 * (10 + 1)),
       (SELECT 1000000 * rate * 7 / 12 FROM db),
       (SELECT least(book * 2 / 10, book - 300) FROM ddb),
       (SELECT greatest(dd, sl) FROM vdb)
