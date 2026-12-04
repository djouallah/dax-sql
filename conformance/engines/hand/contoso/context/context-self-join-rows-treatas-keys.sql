-- Self-join of Staff with each member's manager; per distinct (manager name, manager key) the reports.
WITH j AS (SELECT e.StaffKey AS ek, e.ManagerKey AS emk, m.Name AS mname
           FROM Staff e JOIN Staff m ON coalesce(e.ManagerKey, 0) = m.StaffKey),
     pairs AS (SELECT DISTINCT mname, emk FROM j)
SELECT p.mname, p.emk,
  (SELECT NULLIF(count(*), 0) FROM Staff s WHERE s.StaffKey IN (SELECT ek FROM j WHERE j.mname = p.mname AND j.emk = p.emk))
FROM pairs p ORDER BY p.mname
