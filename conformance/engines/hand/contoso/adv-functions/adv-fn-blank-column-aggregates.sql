-- Staff[ManagerKey] holds a blank: COUNT/COUNTA/MIN/AVERAGE skip it, COUNTBLANK counts it,
-- DISTINCTCOUNT counts it as a value, DISTINCTCOUNTNOBLANK does not.
SELECT count(ManagerKey), count(ManagerKey), count(*) - count(ManagerKey),
       min(ManagerKey), min(ManagerKey), avg(ManagerKey), avg(ManagerKey),
       count(DISTINCT ManagerKey) + CASE WHEN count(*) > count(ManagerKey) THEN 1 ELSE 0 END,
       count(DISTINCT ManagerKey)
FROM Staff
