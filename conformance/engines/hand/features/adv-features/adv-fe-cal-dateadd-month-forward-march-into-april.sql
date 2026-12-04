WITH dd AS (SELECT "Date", "Month", ROW_NUMBER() OVER (PARTITION BY "Month" ORDER BY "Date") AS pos, COUNT(*) OVER (PARTITION BY "Month") AS n FROM "Date"),
months AS (SELECT "Month", LEAD("Month") OVER (ORDER BY "Month") AS nxt FROM (SELECT DISTINCT "Month" FROM "Date")),
src AS (SELECT dd.*, m.nxt FROM dd JOIN months m USING ("Month") WHERE "Date" BETWEEN DATE '2025-03-28' AND DATE '2025-03-30'),
tgt AS (SELECT DISTINCT t."Date" FROM src s JOIN dd t ON t."Month" = s.nxt AND t.pos = LEAST(s.pos, t.n))
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM tgt) AS cnt,
  (SELECT NULLIF(COUNT(*), 0) FROM tgt) AS anchored,
  COALESCE((SELECT SUM("Amount") FROM "Sales" WHERE "Date" IN (SELECT "Date" FROM tgt)), 0) AS sales
