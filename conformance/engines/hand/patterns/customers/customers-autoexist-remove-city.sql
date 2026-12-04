-- Groups: the genders of customers in both filters (auto-exist); the city filter removed inside two measures.
WITH g AS (SELECT DISTINCT Gender FROM Customer
           WHERE Country IN ('France', 'Germany') AND City IN ('Paris', 'Berlin', 'Seattle'))
SELECT g.Gender,
       (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
         WHERE c.Gender = g.Gender AND c.Country IN ('France', 'Germany') AND c.City IN ('Paris', 'Berlin', 'Seattle')),
       (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
         WHERE c.Gender = g.Gender AND c.Country IN ('France', 'Germany')),
       (SELECT nullif(count(*), 0) FROM Customer c WHERE c.Gender = g.Gender AND c.Country IN ('France', 'Germany'))
FROM g
ORDER BY g.Gender
