-- open y: running quantity at Dec 31 of the year before (when the Date table has that day);
-- close m: sales on the month's last day; open q fiscal: sales on the June 30 ending the previous fiscal year
WITH ym AS (SELECT DISTINCT Year, Month FROM "Date"),
sd AS (SELECT CAST(d."Date" AS DATE) AS dt, s.Qty, s.Amount FROM Sales s JOIN "Date" d ON s.OrderDate = d."Date"),
dd AS (SELECT CAST("Date" AS DATE) AS dt FROM "Date"),
r AS (
  SELECT Year, Month,
    (SELECT sum(Qty) FROM sd WHERE sd.dt <= (SELECT max(dt) FROM dd WHERE dd.dt = make_date(Year - 1, 12, 31))) AS open_y,
    (SELECT sum(Amount) FROM sd WHERE sd.dt = last_day(make_date(Year, Month, 1))) AS close_m,
    (SELECT sum(Amount) FROM sd WHERE sd.dt = CASE WHEN Month > 6 THEN make_date(Year, 6, 30) ELSE make_date(Year - 1, 6, 30) END) AS open_f
  FROM ym)
SELECT * FROM r WHERE open_y IS NOT NULL OR close_m IS NOT NULL OR open_f IS NOT NULL
ORDER BY Year, Month
