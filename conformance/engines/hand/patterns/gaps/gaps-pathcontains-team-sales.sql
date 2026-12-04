-- Each employee with the sales of everyone whose path contains them (themselves included).
WITH RECURSIVE t AS (
  SELECT EmployeeKey AS mgr, EmployeeKey AS emp FROM Employee
  UNION ALL
  SELECT t.mgr, e.EmployeeKey FROM Employee e JOIN t ON e.ParentEmployeeKey = t.emp
)
SELECT e.EmployeeKey, e.Employee,
  (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN t ON t.emp = s.EmployeeKey WHERE t.mgr = e.EmployeeKey)
FROM Employee e
