-- Each employee with each of its direct reports; an employee with none is dropped.
SELECT m.EmployeeKey, m.Employee, r.Employee
FROM Employee m JOIN Employee r ON r.ParentEmployeeKey = m.EmployeeKey
ORDER BY m.EmployeeKey, r.Employee COLLATE en_us
