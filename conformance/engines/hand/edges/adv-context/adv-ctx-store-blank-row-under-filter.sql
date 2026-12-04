-- VALUES(Store[StoreKey]): a filter on Store's columns or Country leaves the blank row out; a
-- filter on Product or Sales does not reach Store (the blank row stays)
SELECT
  (SELECT NULLIF(COUNT(DISTINCT StoreKey), 0) FROM Store WHERE Store IN ('Paris Rivoli', 'Paris Bercy')),
  (SELECT NULLIF(COUNT(DISTINCT st.StoreKey), 0) FROM Store st JOIN Country c ON c.CountryKey = st.CountryKey WHERE c.Country = 'France'),
  (SELECT COUNT(DISTINCT StoreKey) + 1 FROM Store),
  (SELECT COUNT(DISTINCT StoreKey) + 1 FROM Store)
