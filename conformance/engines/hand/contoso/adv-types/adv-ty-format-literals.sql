-- FORMAT literals: backslash-escaped and quoted characters are written as is, other non-token
-- characters too; the number goes where its 0 is
SELECT
  '#' || printf('%.0f', 5::DOUBLE),
  printf('%.0f', 5::DOUBLE) || ' unit',
  printf('%.0f', 5::DOUBLE) || ' a;b',
  year(DATE '2024-03-05') || '年' || month(DATE '2024-03-05') || '月' || day(DATE '2024-03-05') || '日',
  printf('%.0f', 5::DOUBLE) || ' €',
  printf('%.0f', 5::DOUBLE) || '!',
  'x' || printf('%.0f', 5::DOUBLE) || 'x',
  printf('%.0f', 5::DOUBLE) || ' %'
