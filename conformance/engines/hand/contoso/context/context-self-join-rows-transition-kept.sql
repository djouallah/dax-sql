-- As the treatas-keys query, but the pair's row also filters Staff[Name] and Staff[ManagerKey] (their lineage).
WITH j AS (SELECT e.StaffKey AS ek, e.ManagerKey AS emk, m.Name AS mname
           FROM Staff e JOIN Staff m ON coalesce(e.ManagerKey, 0) = m.StaffKey),
     pairs AS (SELECT DISTINCT mname, emk FROM j)
SELECT p.mname, p.emk,
  (SELECT NULLIF(count(*), 0) FROM Staff s
    WHERE s.Name = p.mname AND s.ManagerKey = p.emk
      AND s.StaffKey IN (SELECT ek FROM j WHERE j.mname = p.mname AND j.emk = p.emk)),
  (SELECT count(*) FROM Staff)
FROM pairs p ORDER BY p.mname
