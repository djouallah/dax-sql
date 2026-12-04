-- The role secures Product; security filters flow one way (Product -> Sales), CROSSFILTER does not
-- carry them on to Customer, and the query puts no filter on Sales: every Customer row counts.
SELECT count(*) AS n FROM Customer
