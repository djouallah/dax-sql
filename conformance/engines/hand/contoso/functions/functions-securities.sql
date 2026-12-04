-- Discounted securities over the year fraction yf from settlement to maturity (basis 1:
-- actual days over the average length of the years spanned (one year: that year's length, or 366
-- when a February 29th falls in the span); basis 2: actual days / 360):
-- DISC = (redemption - price) / redemption / yf; INTRATE = (redemption - investment) / investment / yf;
-- RECEIVED = investment / (1 - discount * yf); PRICEDISC = redemption * (1 - discount * yf);
-- YIELDDISC = (redemption - price) / price / yf. Treasury bills over the days d to maturity:
-- TBILLPRICE = 100 (1 - discount d / 360); TBILLYIELD = (100 - price) / price * 360 / d;
-- TBILLEQ = 365 discount / (360 - discount d). DOLLARDE = whole + fraction part * 10^digits / divisor;
-- DOLLARFR = whole + fraction part * divisor / 10^digits (digits: those of the divisor).
WITH b1 AS (SELECT a, m, datediff('day', a, m) AS days,
                   CASE WHEN year(a) = year(m) THEN datediff('day', make_date(year(a), 1, 1), make_date(year(a) + 1, 1, 1))
                        WHEN m <= a + INTERVAL 1 YEAR THEN 365 + (EXISTS (SELECT 1 FROM range(a, m + 1, INTERVAL 1 DAY) r(x) WHERE month(x) = 2 AND day(x) = 29))::INT
                        ELSE datediff('day', make_date(year(a), 1, 1), make_date(year(m) + 1, 1, 1)) / (year(m) - year(a) + 1.0) END AS ylen
            FROM (VALUES (DATE '2018-07-01', DATE '2048-01-01')) v(a, m)),
y2(k, yf) AS (VALUES ('intrate', datediff('day', DATE '2008-02-15', DATE '2008-05-15') / 360.0),
                     ('received', datediff('day', DATE '2008-02-15', DATE '2008-05-15') / 360.0),
                     ('pricedisc', datediff('day', DATE '2008-02-16', DATE '2008-03-01') / 360.0),
                     ('yielddisc', datediff('day', DATE '2008-02-16', DATE '2008-03-01') / 360.0)),
tb AS (SELECT datediff('day', DATE '2008-03-31', DATE '2008-06-01') AS d)
SELECT (SELECT (100 - 97.975) / 100 / (days / ylen) FROM b1),
       (SELECT (1014420 - 1000000) / 1000000.0 / yf FROM y2 WHERE k = 'intrate'),
       (SELECT 1000000 / (1 - 0.0575 * yf) FROM y2 WHERE k = 'received'),
       (SELECT 100 * (1 - 0.0525 * yf) FROM y2 WHERE k = 'pricedisc'),
       (SELECT (100 - 99.795) / 99.795 / yf FROM y2 WHERE k = 'yielddisc'),
       (SELECT 100 * (1 - 0.09 * d / 360.0) FROM tb),
       (SELECT (100 - 98.45) / 98.45 * 360.0 / d FROM tb),
       (SELECT 365 * 0.0914 / (360 - 0.0914 * d) FROM tb),
       trunc(1.02) + (1.02 - trunc(1.02)) * pow(10, ceil(log10(16))) / 16,
       trunc(1.125) + (1.125 - trunc(1.125)) * 16 / pow(10, ceil(log10(16)))
