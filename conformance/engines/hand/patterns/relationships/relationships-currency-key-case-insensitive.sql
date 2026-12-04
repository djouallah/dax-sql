-- Text keys compare without regard to case: the EUR sales four ways, the code as the model stores
-- it, AUD's name and the USD rate rows.
SELECT (SELECT SUM(Quantity * "Net Price") FROM Sales s WHERE lower(s.CurrencyCode) IN (SELECT lower(CurrencyCode) FROM Currency WHERE lower(CurrencyCode) = lower('eur'))),
       (SELECT SUM(Quantity * "Net Price") FROM Sales WHERE lower(CurrencyCode) = lower('Eur')),
       (SELECT SUM(Quantity * "Net Price") FROM Sales s WHERE lower(s.CurrencyCode) IN (SELECT lower(CurrencyCode) FROM Currency WHERE lower(CurrencyCode) = lower('EUR'))),
       (SELECT SUM(Quantity * "Net Price") FROM Sales s WHERE lower(s.CurrencyCode) IN (SELECT lower(CurrencyCode) FROM Currency WHERE lower(CurrencyCode) IN (lower('eUr')))),
       (SELECT CASE WHEN COUNT(DISTINCT CurrencyCode) = 1 THEN MIN(CurrencyCode) END FROM Currency WHERE lower(CurrencyCode) = lower('eur')),
       (SELECT CASE WHEN COUNT(DISTINCT Currency) = 1 THEN MIN(Currency) END FROM Currency WHERE lower(CurrencyCode) = lower('aud')),
       (SELECT NULLIF(COUNT(*), 0) FROM ExchangeRate WHERE lower(CurrencyCode) = lower('usd'))
