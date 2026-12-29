# Design

Written by [N.S. Devaraj](https://github.com/nsdevaraj).

## The problem

DAX has no direct SQL equivalent. A measure is evaluated in a filter context that the query
sets: the groups of SUMMARIZECOLUMNS, CALCULATE's filters, and context transition from the
rows of an iterator. That context reaches a table only along its relationships. SQL has none
of this.

The SQL generator the analytics-as-code dashboard had before this package wrote the SQL for
the constructs its page used, case by case. This package translates DAX's rules instead, so
that a query it has not seen comes out right.

## The approach

The approach chosen is the filter context as a value at compile time, with a plan that is
correlated, then fused and unnested. Two alternatives were set aside:

- **A cost-based planner**, which splits work into formula-engine and storage-engine queries
  as VertiPaq does. It would write faster SQL, but at several times the work.
- **An interpreter in JavaScript** over rows fetched from the engine. That is not a compiler,
  and it moves the data to the browser.

The compiler walks the DAX with an environment holding:

- the filter context;
- the row contexts;
- the variables in scope;
- the columns SUMMARIZECOLUMNS groups by;
- the shadow filter context, which ALLSELECTED restores;
- the measures being expanded, and the calculation items applied to them.

Wherever DAX would change the filter context at run time, the compiler builds a new one at
compile time. Every aggregate ends up as "the rows of model table T that this filter context
keeps, aggregated".

### The filter context

A filter constrains some model columns (`context.js`) in one of three ways:

- **`bind`**: a column equals a value. Context transition and group keys produce these. The
  value can be an outer row's column, so the plan is correlated until it is unnested.
- **`pred`**: a predicate on the columns, for a boolean CALCULATE filter like `T[c] > 5`. It
  is `FILTER(ALL(T[c]), …)` read on each row.
- **`rel`**: the rows of a table, matched on its columns' lineage, for a table filter
  (`TREATAS`, `VALUES`, `FILTER(…)`). Rows of a model table (`FILTER(Sales, …)`) filter its
  expanded table.

Removing filters from columns (`ALL`, or a new filter on the same column) keeps what a filter
says about its other columns (`narrow`).

Context transition on a row of a model table binds each of its columns. With a key, the
other columns' binds are `implied` by the key's: they are not written while the key's bind
is in the context, and are once something removes it (ALLEXCEPT, REMOVEFILTERS of the key).

CALCULATE (`compiler.js`, `calculateCtx`) works in four steps:

1. It evaluates the filter arguments in the outer context.
2. It turns the row contexts into binds.
3. It applies the relationship modifiers, then the removals.
4. It removes what the context said about the filters' columns (unless `KEEPFILTERS`) and
   adds the filters.

A filter on a date table's date column also clears the rest of that table: the unique date
column of a table marked as a date table, or any date column on the one side of an active
relationship (`model.js`, `isDateKey`). A day tagged by a calendar without such a key
replaces filters on the table's tagged units, but leaves its other columns filtered. This
also applies in context transition. A filter on a
calculation group's name does not clear its ordinal: grouped by both, the row's ordinal stays
in the context, while the item applied follows the name (see calculation groups below).

SUMMARIZECOLUMNS' filter arguments on the columns of one table are one filter (auto-exist,
`autoExist`): the combinations of those columns the table holds under all of them. The
columns it groups by on that table are among them, each level of groups with its own (a
subtotal's without the ones it drops), and each group binds its values: a measure that
removes one filter leaves the others to the values they have with that group's key.
The values a table's grouping columns take are decided by those filters on its own columns
and by the context around SUMMARIZECOLUMNS (`keyFilters`), not by its filter arguments on
other tables, even ones that reach it: those only make expressions blank.

**ALLSELECTED.** The environment holds the shadow filter contexts, innermost last. Each one
covers some columns and says what values they had:

- An iterator's (`iter`) covers the columns of the table it iterates that have a lineage. Its
  values are that table's rows.
- SUMMARIZECOLUMNS' covers the columns it groups by. Its values are theirs under its filters
  on them: a filter on another column alone narrows the groups, not the shadow. One merged
  with a filter on them (auto-exist) narrows both.
  A filter marked `NONVISUAL` is not one of those: the shadow covers its columns too, and
  their values are those the other filters leave them.

`ALLSELECTED` (`allSelected`) removes the filters on each column it acts on that a shadow
covers, and adds the filter of the last shadow that covers it (`shadowFilter`):

- When the shadow's values are some columns' values under a filter context (VALUES, ALL, a
  table's rows, SUMMARIZECOLUMNS), and every filter of that context the current one lacks is
  on those columns only, the filter is those filters put back. Any row they allow has values
  in the shadow, so this is exact, and it is the SQL the query had before.
- When the shadow's values are other rows (a FILTER, say), the filter is those rows.
- Otherwise it is `VALUES` of the columns under the shadow's filter context.

Columns no shadow covers keep their filters, or lose them for `ALLSELECTED(column)`. As a
table, `ALLSELECTED(column)` starts from no filter at all, and `ALLSELECTED(table)` from the
filters on its expanded table's columns only.

### The model's features

- **Calculated tables** are compiled once each (`index.js`, `calcTable`) in an empty
  environment. The SQL writes each as a `MATERIALIZED` CTE whose columns are renamed to the
  model's, so that a scan reads it as it reads any table's rows. It is written without the
  query's filters and without row-level security.
- **Calculation groups** are applied where a measure is referenced (`applyGroups`), from the
  highest precedence. What a group's filters select is read off the filter context, from the
  filters on its name column (`itemFilters`) only. They do not meet a filter on the ordinal:
  name "PY" on a row of another item's ordinal applies PY, though `VALUES` of the group there
  is empty.
  - Filters known at compile time (a constant, a predicate on the group's column, a table of
    constants) keep the items they allow. One item replaces the measure. Several, or none,
    take the group's selection expressions, or else leave the measure alone.
  - A filter known only at run time (SUMMARIZECOLUMNS grouping by the group's column) makes
    the measure a `CASE` on the group's selected value, with a branch per item. Inside a
    branch the selection is known (`withKnown`), so the measures under it do not branch again.
  - The branches are only for the items the filter can select (`filterItems`). A bind to a
    row of a table, a predicate comparing the column with another row's column, and a table
    filter are read back to the table their values come from (`itemsOfTable`): the group's
    rows under some filters, a FILTER of them, constants. An item returning text then does not
    make the other items' numbers text where it cannot be selected.
  - The items applied are carried along (`cgApplied`), into the measures under the item and
    the measures it names. An item already applied is skipped, as DAX ignores a second
    application of the same item.
- **Row-level security.** Each role's table filters are compiled as predicates on a row of
  their table, and make up a filter context of their own. Its relationships are those
  security moves along (`securityState`): each active one from its one side to its many side,
  both ways, or not at all, as its security filtering behavior says. `securityConds` writes
  that context's conditions on every scan with the code that writes any filter context's
  (`conds`). The filters then reach the scan from its expanded table, and as semi-joins across
  relationships that filter both ways and many-to-many ones, from table to table. The
  conditions of several roles are joined with `OR`. They are not part of the query's filter
  context, so no modifier removes them. Calculated tables and the model's calculated columns,
  and the security filters themselves, are written without them (`unsecured`); a column the
  query defines is computed with the query, under them. A table filters another back over a
  relationship that filters both ways only for the query when the query filters it: that is
  decided on its scan without security, and the rows that filter are its secured ones. When
  it does, and a secured table reaches the filtered table that way and another (it filters
  the table that filters it back), that is DAX's error that join paths must form a tree
  (`securityTree`, where the filter comes back: `conds`, and a fused group's keys).
- **PATH** walks at most 64 levels (`ir.PATH_LEVELS`), a limitation: a hierarchy of unknown
  depth is a transitive closure, which relational algebra (and Substrait, which has no recursive
  relation) cannot express, so the plan joins the table's (key, parent) rows to themselves level
  by level, 64 levels, with no recursion (`Lowerer.paths`; the compiled SQL: `Dialect.paths`).
  A row whose parents reach no blank parent within them (deeper, an orphan, a cycle: an error in
  DAX) has a blank path. The other path functions (PATHITEM, PATHLENGTH, …) are functions of its
  text.
- **Field parameters** are calculated tables with `NAMEOF` cells, which are constants.
  `expandFieldParameter` reads the table's expression to list the fields a selection stands
  for.

### The blank row

A Direct Lake model has a row of blanks in every table on the one side of a relationship,
whatever the keys (an Import model adds it only when the many side holds a key the table lacks),
unless every relationship the table is the one side of, an inactive one too, relies on
referential integrity (TMSL's `relyOnReferentialIntegrity`),
and lists it in `VALUES`, `ALL` and the groups of SUMMARIZECOLUMNS. So does dax-sql (`withblank`,
`blankexists`; `Lowerer.blankRow`), under the filters, row-level security and the row's own
blanks; option `assumeIntegrity` leaves it out. A fact row whose key the table lacks (a blank one
too) belongs to it. `DISTINCTCOUNT` is `COUNTROWS(DISTINCT(...))`: it does not count it. The
`orphans` facts do not decide whether the row is there in Direct Lake: no scan for missing keys is needed.

With `semantics: 'import'` a missing key on any regular relationship adds the row, even
on an inactive relationship. The blank itself can add a missing key one table further up.
The test reads unfiltered keys, as at refresh; security and query filters apply to the
resulting blank row. Without `orphans` facts the SQL checks the keys at execution, so a
compiled statement follows changes to the data. `assumeIntegrity` skips the checks and
the blank row. Import reads stored text with trailing spaces removed and a 32,766 character
limit regardless of `trailingSpaces`. The option does not emulate Import storage metadata.

A blank in a table filter must match the fact rows that have no row of the table, and a NULL
stored in a column, so membership (`member`) is null-safe where both sides can be blank
(`blankSide`, `mayHoldNull`, `mayBeBlank`): a column read through a join that may find no
row, a column that is not a key, a constant blank. It stays a plain `IN`
elsewhere. When the table reads no outer row, the null-safe form is
`x IN (…) OR x IS NULL AND EXISTS (… IS NULL)`, as fast as `IN`; otherwise it is `EXISTS`
with `IS NOT DISTINCT FROM`. A many-to-many relationship matches its columns' values the same
way, a blank meeting a blank (`conds`, and the fused groups' join to its pairs).

The blank row is one row whichever fact reaches it: a filter of one fact's rows (a SUMMARIZE
group, a context transition, `FILTER(Sales, …)`) whose rows have no store reaches every row of
another fact that has none, whatever their keys (NULL, empty, a key the store table lacks),
as Power BI answers (edges `relationships-null-store-key-*`).

### Relationships

`model.js` answers two questions under the relationship changes of the current context
(`USERELATIONSHIP`, `CROSSFILTER`):

- **`expand(T)`**: the tables reached from T through many-to-one relationships, each with its
  join path. This is DAX's expanded table.
- **`inbound(T)`**: the relationships through which a filter enters T from outside its
  expanded table. These are the one side of a bidirectional relationship and either side of a
  many-to-many relationship.

When a scan of T is written, a filter applies on the columns it shares with T's expanded
table, through joins. A filter arriving through an inbound relationship applies as a
semi-join, recursively, without returning to where it came from.

### The query plan

A query's plan is the work an engine has to do for it, as relational algebra, knowing nothing
of any engine (`explain(query)` draws it):

```
π  Category, Sales = sum
└─ σ  sum ≠ BLANK                                SUMMARIZECOLUMNS leaves out blank rows
   └─ π  …, sum
      └─ ⟕  Category ≡ key                       the measure, joined to the groups
         ├─ δ  Distinct                          the groups: the column's values
         │  └─ π  Category.Category
         │     └─ ▭  Category
         └─ γ  by key = Category.Category; SUM(Sales.Amount) → sum     [Sales Amount]
            └─ σ  rows ≠ BLANK                   TREATAS: the rows of 2024
               └─ π  …, rows
                  └─ ⟕  Date.Year ≡ key
                     ├─ ⟕  Category.CategoryKey = Product.CategoryKey   Sales' expanded table
                     │  ├─ ⟕  Product.ProductKey = Sales.ProductKey
                     │  │  ├─ ⟕  Date.Date = Sales.OrderDate
                     │  │  │  ├─ ▭  Sales
                     │  │  │  └─ ▭  Date
                     │  │  └─ ▭  Product
                     │  └─ ▭  Category
                     └─ π  …, rows = NULLIF(count_star, 0)
                        └─ γ  by key = Value; COUNT(*) → count_star
                           └─ ▭  Values {2024}
```

for `SUMMARIZECOLUMNS(Category[Category], TREATAS({2024}, 'Date'[Year]), "Sales", [Sales Amount])`.
`lower.js` writes the query as DAX evaluates it, a measure for each group and the filter
context as semi-joins; the optimizer's passes (`passes/`) make that the plan above, for every
engine: the measure is one grouping by the groups' key, the filter a grouping of its values.
`≡` is a blank matching a blank, `…` the columns a projection passes on.
The plan is made of simple operators any engine can run, and nothing else (no SQL text):

- **Relations:** scan, values, σ select, π project, δ distinct, γ aggregate, join (inner, left,
  cross), ∪ union, ω window (row number, rank, dense rank, count of the partition), series
  (GENERATESERIES), a definition read again (▭ V1), and the result's
  sort and limit.
- **Scalars:** columns, literals, CASE, and standard operators: `=` (NULL matches nothing), `≡`
  (a blank matches a blank: a join's key), `<>` `<` `≤` `>` `≥`, AND OR NOT, IN, IS NULL,
  `+` `-` `*` `/`, COALESCE, NULLIF, CAST, and standard functions (abs, round, power, upper,
  length, substring, extract_year, add_days, add_months, date_trunc_month, date_diff_day, …).
- **Aggregates:** SUM, AVG, MIN, MAX, COUNT, COUNT(*), COUNT(DISTINCT), STRING_AGG, MEDIAN.

DAX's runtime errors are in the plan: a fixed decimal past its range, several values where one
is expected (a scalar subquery's table), a percentile's rank outside 1..n are an `error` call
in the branch of a CASE that takes them. Substrait has no error function: it is a named lambda
whose body casts the message (a text no number reads as) to a number, which fails. Each dialect
writes its own (DuckDB's `error()`, a failing cast on T-SQL); Polars and
Spark SQL compute a CASE's branches no row takes, so there it is a blank (a mismatch there). The optimizer's last pass (`passes/standard.js`) writes DAX's operators,
functions and aggregates with those: a blank compared as 0 is a COALESCE, DIVIDE a NULLIF, a count of no rows
a NULLIF of COUNT, DISTINCTCOUNT a COUNT(DISTINCT) and a count of the blank, a fixed decimal a
round to four places, a date's serial number microseconds from day zero, a percentile the
values numbered and the two around the rank. No DAX operator, function or aggregate is left in
an optimized plan (`operators.mjs` fails on one). What standard SQL has no one function for is
defined once as standard functions (`passes/text.js`), so the plan holds standard functions only:
a number with a fraction or a date as DAX writes it (15 significant digits as a whole number, the
point where the exponent puts it; a date en-US), FORMAT and FIXED (the pattern, parsed, written
out), COMBINEVALUES, SUBSTITUTE's instance number, text read as a date (en-US forms too), UNICODE.
TODAY, NOW, UTCTODAY and UTCNOW are Substrait's execution context (its current date, its
current timestamp read in the session's zone or in UTC, once for the plan), each named for the
engine's own. RAND, RANDBETWEEN, GCD, LCM and UNICHAR have no function or expression in Substrait:
each is a `dax_*` call (`extension:dax-sql:dax_scalar`, below) in the shared plan.
A dialect that cannot write it reports an `ERROR`, as does a portable
`substrait()`. UNICHAR of a constant is its character, a constant too.
A value a definition reads more than once is bound: a column of a projection the standard pass
puts below the relation whose scalars read it. A double is never cast to text (engines each write
one their own way), only a whole number.

No query plan holds an apply or an EXISTS correlated to a row, as the plan before the passes
does (`plan(query, { optimize: false })`, which `explain` draws; it has no SQL).
`conformance/engines/dax-sql/operators.mjs` checks every query of the suite against all that,
in CI, and counts the operators the plans use.

A table VAR and a calculated table are definitions (▭ V1, drawn below the tree): evaluated
once, as DAX does, and read at each use.

The passes (`src/passes/`) rewrite the plan into one that means the same, for every engine. There are
two ways through them: the one `compile` writes every engine's SQL from, and `plan`, `explain`,
`planSql` and `substrait` give (unnested, below); and the optimizer's own (`{ optimize: true }`),
which decorrelates the plan another way and which CI holds the first to, query by query.
The optimizer's first pass is decorrelation: an apply, and
an EXISTS a row reads, become joins and groupings. An aggregate whose rows match the outer row
on equal values is its rows grouped by those values, left-joined to the outer rows (the plan
above: one γ by Category, and TREATAS a γ by its value); any other is unnested in general
(Neumann & Kemper): the distinct values it reads (D) pushed down its operators, joined back.
A subtree that reads some of D's columns is unnested over their distinct values only, joined to D
on them. Then fusion (`fuse.js`: measures grouped by the same keys over the same rows, one
grouping), joins (`joins.js`: a filter over a cross join, a join), the standard operators
(`standard.js`), exact sums (`exact.js`: a comparison of two sums of floating-point values, as
a running total's, has them added as decimals, the same in any order) and sharing (`share.js`:
a subtree held more than once, up to its columns' ids, one definition read where each was),
inlining (`inline.js`: a definition read once, its relation where it is read), renames
(`renames.js`: a projection that only names its input's columns anew, dropped; one of columns and
their COALESCE with a constant, written into the projection above it) and
pruning (`prune.js`: each relation keeps the columns something above it reads; a distinct all
its columns, a grouping all its keys).
`planSql(query)` writes the query plan in a dialect's SQL.

**Every engine's SQL is the plan's, through Substrait.** `compile` lowers each statement with the
compiler's decisions built in (`lower.js`'s `Fusion`: a level's measures over
the same rows one grouping by its keys; a table filter that reads the keys a mapping of (keys,
value) computed once; the fact grouped by its join keys before the dimensions, with a semi-join
of each dimension's condition that a blank fails, a DAX `=` of a constant other than BLANK, 0,
"" or FALSE included (`Fuel = "Rooftop solar"`); the same for an iterator's, a FILTER's and an
ADDCOLUMNS' rows, VALUES' and ALL's with the blank row too),
writes the plan as Substrait (`substrait.js`), reads it back (`substrait-read.js`) and writes the
dialect's SQL from what it read. Every engine is given the same plan, unnested: its measures
fused, its scalars standard, no apply and no correlated EXISTS left to it (DuckDB unnests them
itself, but over the suite it is faster given none, and one plan is one to check); then exact sums,
sharing, inlining, renames and pruning. Of a calculation
group's two forms, the smaller plan after the passes is kept. A column is named by its order in
the query (`_c1`, `_c2`, …), so a query compiles to the same SQL each time. There is no other
way to SQL: no fallback, no option to another writer. Speed (`perf.yml`) holds each push's SQL to the commit before's.

**The plan, unnested** (`unnest.js`): the lowered plan
(fused, its scalars standard) with no apply and no correlated EXISTS. It is a second
decorrelation, beside the optimizer's, and is top down (Neumann, BTW 2025).
A correlated EXISTS is a count of its rows (> 0), and no condition where the join leaves only rows
with one (`outer.js`). Each apply, from the top, has its right pushed down operator by operator. A
condition `F = x` binds the outer column F to the rows' own x, with no D. Where nothing binds F,
D = δ(π_F L) is joined in at the operator that reads it, on the condition when that is a range. D is read off the relations inside L that have its values: down
projections, filters (each one D's too where it reads their columns) and groupings, an inner or
cross join's two sides crossed, but a left join with columns of F on both sides read itself (a
fact's rows to its dimensions: their values crossed are their sizes multiplied, 1,097 dates × 16
titles × 47 colors × 4 currencies where the rows have some thousands). `EXISTS(σ a ≡ x (R))`, x
the row's column, or a date or a whole number worked out of its columns, and R reading nothing else
of the row, is a join to R's distinct values of a, not a count of R for each row (a
LASTNONBLANK's date matched to each rate row: R computed once for each value of D, not for each
pair; DATEADD's month ends, each matched by the day before it, with no D of theirs). A grouping of
no key is grouped by F and left-joined from L, a count over no rows 0. An apply inside the right is
pushed into its left and unnested there, its
D carrying the columns of every level. Nothing stays an apply. Then joins, outer joins, fusion,
sharing, inlining, renames and pruning. CI holds it to the contract (`operators.mjs`) and runs
the suite through it on DuckDB, Fabric, Polars and Spark SQL.

**Substrait is the plan the SQL is written from** (`substrait.js`, `substrait-read.js`):
`planSql` writes the plan as Substrait (the specification on main) and reads it back, and every
dialect's SQL is written from what it reads, so nothing reaches an engine that the Substrait does
not carry. The plan's relations are Substrait's own: an apply is a `LateralJoinRel` (outer
references by `rel_reference`), GENERATESERIES the standard `generate_series` table function, a
membership an `in_predicate`, a definition read twice a `ReferenceRel`. Its functions are
Substrait's standard ones; a plan function no single standard function means (DATEDIFF, TRUNC,
EDATE, a part of a text, FORMAT) is a named lambda, its body its definition in standard functions
and its name which function it is, so a dialect with one of that name writes its own (T-SQL's
FORMAT). Hints carry what the reader needs and no consumer does: each relation's columns named
(`output_names`), a scan's model table, a distinct or a series written in another relation's form
(`alias`). CI checks that every plan parses as a `Plan` message of Substrait main's protos with
each function one its extension file declares (`substrait_check.py`).

The engines share typed scalar calls under `extension:dax-sql:dax_scalar`
for semantics without a portable lowering. Portable `substrait()` export rejects a plan
that needs these calls. Consumers that implement them can explicitly request
`substrait(query, { duckdbExtensions: true })`; the returned `dax` list names every required
extension. The option keeps its original name and the reader accepts the old
`extension:dax-sql:duckdb_scalar` URN. Row-dependent FIXED has the same 37-place
plan everywhere; only the Fabric SQL printer limits its CASE to 22 places.

### The intermediate form

`ir.js` defines two kinds of node:

- **Scalars:** `lit`, `col`, `op`, `fn`, `case`, `agg`, `exists`, `insub`.
- **Tables:** `scan`, `filter`, `project`, `distinct`, `group`, `topn`, `cross`,
  the set operations, `rows`, `series`, `join` (NATURALINNERJOIN and its kind), `subindex`
  (SUBSTITUTEWITHINDEX), `generate`, `sc` (SUMMARIZECOLUMNS), `shared` (a table VAR),
  `onerow`, `prefix`, and `window` (INDEX, OFFSET, WINDOW).
- **Scalars added for those:** `wrank` (RANK, ROWNUMBER).

A row is a `RowRef`; an expression names a row's column through it. `freeRows(x)` says which
rows from outside an expression or table it reads, which is the correlation of its SQL.

## SQL

`lower.js` builds each table as a `Block`: one SELECT under construction and a resolver for the
columns of its input row. A FILTER over a scan becomes a WHERE on it; anything that cannot
extend a block wraps it in a subquery.

**A scan** is the table joined to the related tables it needs, with the filter context as its
WHERE.

- A dimension key is read off the fact's foreign key under `assumeIntegrity` (no orphan key).
  A relationship's referential-integrity flag is DirectQuery's and changes nothing: an orphan
  key's dimension key is blank.
- A `rel` filter is `IN` for one column and `EXISTS` for more.

**An aggregate** is a value over its table's block, correlated to the rows it reads.
`passes/unnest.js` makes it a grouping joined to them.

**Fusion.** The below-join and below-mapping rewrites live in `passes/preaggregate.js`.
They run while lowering still distinguishes mappings from ordinary joins. Scan sharing
and grouping selection still need the open blocks and row scopes of the lowerer.
The later relational rollup rewrites are individually traced and checked in pipeline order.

**A bound read off one row, on DuckDB** (the fine fact's rows after the daily one's last day): the
plan joins it like any relation; DuckDB's dialect prints it as a scalar subquery in the fact scan's
own filter (`prepareSql`, `dialects/duckdb-bounds.js`). DuckDB takes a join it finds twice in a
statement as one shared subplan, without the bound: 20.6 million rows joined, then all dropped (#68).
A bounded scan read more than once is therefore one `MATERIALIZED` definition of its own.

In a SUMMARIZECOLUMNS level, or a ROW, an aggregate over a scan joins a fused
group when the scan reads no row except the group's keys. Each fused group is one CTE:

```sql
SELECT <keys>, <aggregates> FROM <table + joins> WHERE <other filters> GROUP BY <keys>
```

The CTE is `LEFT JOIN`ed to the groups. Aggregates are grouped together when they share the
same table, relationship state, keys, and other filters (the filters compared as SQL).

- **Filters of their own.** Aggregates by the same keys over the same tables whose filters
  differ only on the tables the scan joins share the scan: the filters they all have are its
  `WHERE`, each one's others its `FILTER`. Different filters on the scanned table's own
  columns normally keep separate scans so the engine can skip rows. When the query also
  asks for an unrestricted aggregate, fusion considers it before its fact slices, even if
  the total comes last in the result. By keys, only aggregates that
  are blank over no rows join such a group (not `count0`, `dcount0`, `hasone`): the group
  has a row for a key where only another aggregate has rows, and there each of them must be
  blank, as its own group would have no row.
- **Totals from the groups.** An aggregate by some of a group's keys, or by none, over the
  same rows or fewer (filters of its own on the joined tables, as its `FILTER` in the group):
  the group's values added up by those keys, from the group's CTE, not a second scan. Sums,
  counts, minima and maxima; an average is its sum over its count. The group can be in a
  level before, so a `ROLLUPADDISSUBTOTAL` subtotal reads the detail level's group. The
  levels' CTEs are written once every level is known.
- **Blanks a scan rules out.** Where one condition of a scan compares a column with a
  constant that a blank fails (`date >= DATE '…'`), the others need not say what a blank
  does: `OR date IS NULL` and `COALESCE(date, <blank>)` go, and the engine can skip rows on
  what is left.
- **A sum of fixed decimals** (`SUMX` of a product of currencies) rounds each row to four
  places and checks the range once, on the largest (`MAX(abs(x))`), instead of row by row.
- **A table's rows grouped first.** A fused group's sums, counts, minima and maxima
  are taken by the scan's keys before its joins to the one side, then added up by the
  grouping columns; a condition on a joined table (a slicer, a role's filter on a dimension)
  is the outer query's, as each group of keys meets one row of it. An aggregate that stays a subquery of each row (last year's sales by
  month, a measure for each row an iterator reads) reads the table grouped once, in a CTE,
  by the columns its joins and its conditions on other rows read: a million rows joined to
  their dates for each month took 12 s, their groups 0.1 s. A sum of floating-point groups
  is added in the values' own order, so that a measure written twice is the same to the last
  digit.
- **Time intelligence by the group's keys** (a period's dates, its dates a year before, a year
  to date): the filter is a mapping of (key, date), a CTE over the key columns' values and the
  Date table alone, joined to the scan, which is grouped by the key in the level's GROUP BY.
  Each group otherwise had a subquery of its own over the fact table; Fabric could not plan a
  SELECT holding one correlated by a period's range beside one by shifted dates. Its keys are
  the values the level's filters keep (seven days, not the calendar). Fabric cannot plan a
  level that holds a mapping beside such a subquery the mapping does not take, or a mapping
  that holds one beside another mapping: on T-SQL that query is written with subqueries alone.
- **One scan for the groups that differ only in their dates.** A level's groups of one table
  (the same rows but for a mapping, or a condition on a table joined to its one side: a
  quarter's sales, its sales a year back, its year to date) read one grouping of the table, a
  definition, by the columns their keys, mappings and conditions read, each group joined to
  its mapping and grouped again (sums of sums, counts added up). That grouping is by the keys
  every group has and by columns of a joined table one group names a row of (a date's quarter
  and year are no more groups than its dates); its rows are those some group keeps (the union
  of their dates). Three scans of the fact for revenue, YoY and YTD by quarter were one.
- **A subtotal read off the detail.** A group of a SUMMARIZECOLUMNS level under the same
  conditions as another level's, by some of its keys, is that group's grouping added up again
  (sums of sums, counts added up, the minimum of minima): the levels of ROLLUPADDISSUBTOTAL
  (the detail, each subtotal, the total) read one scan of the fact, a definition.
- **SUMMARIZECOLUMNS by one calculation group's column** is a level for each item, the item
  applied as it is, or one level whose measures are a CASE on the item, whichever SQL is
  smaller: a measure that sets the group's filter itself is the same for every item, and split,
  a copy for each. Two groups crossed are split.
- **RANKX's two sides** (the row's value and each ranked row's) are the same measure written
  twice: their sums of floating-point values are added as DECIMALs, the same in any order.
  DuckDB's threads add a column's values in an order of their own, and over three million
  rows a row ranked below itself, or sixth of five.

Inside a fused scan, a filter that reads a key the scan is itself filtered to reads the scan's
own column instead. Its correlation moves from the group to the row, which joins well.

**The groups of SUMMARIZECOLUMNS.** Every expression can be blank only when its fused groups
have no row (`support`). When that holds, and each of those groups' scans keeps the filters
that decide the keys' combinations (those reaching a key's table), the groups are the union of
those groups' keys. Otherwise they are the combinations of the keys' values (each table's
existing combinations, cross-joined) and the expressions are evaluated on each. `ROLLUPADDISSUBTOTAL` is a `UNION ALL` of the levels; each call is an axis,
and the levels of several are crossed.

**Text:** `=`, `<>` and `IN` on text compare each side with its ASCII letters in upper case
(`Dialect.asciiUpper`: "black" is "Black", "é" is no "É"), on every engine; before and after
compare the texts' sort keys (`textSortKey`; T-SQL's order is its collation's). DuckDB text ordering, including MIN/MAX and CONCATENATEX's order,
uses ICU word-sort keys for the model culture (en-US by default), including when both
operands of an ordering comparison are literals. `DISTINCT` and grouping
of text a query makes (a constant, a row of `ROW` or `{ }`, an expression; not a model
column's values) fold its ASCII letters' case, and keep a group's first spelling, as Power BI
does (`foldText`): `DISTINCT(UNION(ROW("c", "RED"), ROW("c", "red")))` is one row, "RED".
An `ORDER BY` of a text column computes its key once for each distinct text and joins it back
(`keyTextsOnce`, DuckDB): an ICU key a row was half the time of a chart of 40,000 rows and 500 names.
A relationship's text keys are joined as they are stored where the caller knows that none is another
only by ignoring case (`mixedCase`; `spelledAlike`, plan-sql.js): the engine then hashes the column
and skips the rows its statistics rule out. So are two facts' keys of one table, where one of them has
all its keys there. Not on T-SQL (`binaryText`), whose `=` is its collation's.
`SEARCH` and
`CONTAINSSTRING` are without regard to case, as they are defined.

A SQL query of a model with no DAX in it is the exception: there
is no Power BI answer to match, so its text is compared, grouped and sorted by the engine, with
plain operators (`sqlText`, index.js), and `LIKE` is by case. Such a model is an Apache Ossie
document whose metrics and fields are all SQL (`sqlOnly`; `holdsDax`, formats/tmsl.js). Any DAX in
the model or the query, and every text in the query is compared as Power BI does: one rule a query,
so that its filters, groups and joins agree.

**NaN:** DuckDB orders NaN above every number and equal to itself; a comparison of a computed
double there is false with NaN (`<>` true), as in Power BI (`nanCompare`). A model column as
stored is compared as it is.

**One value as a table.** `VALUES(c)` under a bind on `c` is `onerow(v, exists)`, not a scan.

- `EXCEPT` and `INTERSECT` of it are conditions.
- `CROSSJOIN` with another table is a `prefix`.
- As a filter, it is a bind guarded by its condition.

This keeps measures like the aac model's "days the daily table lacks"
(`EXCEPT(VALUES(dim_calendar[date]), …)` under a group's date) in fused groups. As correlated
subqueries, they took 30 s on 1.6 million rows; as fused groups they take 0.2 s.

**Window functions.** The relation is numbered within its partitions (`numbered`): its
columns, the ORDERBY and PARTITIONBY values, and `ROW_NUMBER`, `COUNT`, `RANK` and
`DENSE_RANK` over them, ties broken by all the relation's columns. The current rows are those
whose columns equal the outer values (`currentRows`); a column with no outer value matches
any of its values in the filter context, through `EXISTS`. INDEX, OFFSET and WINDOW join the
numbered rows to the current rows on position (`windowRows`); RANK and ROWNUMBER read the
current row's number, when there is one current row.

**START AT** is a `WHERE` on the ordered columns: the rows after the values, compared one
column after the other in each column's direction, or equal to them.

**FORMAT.** `format.js` reads a pattern into a description that does not depend on the
engine (sections, digit placeholders, literals; date tokens). `dialects/duckdb-format.js`
writes it:

- The value is bound once with a list comprehension (`[body FOR v IN [value]][1]`), so the
  body can use it many times without computing it again.
- A number is rounded the way Excel and VB do it: to 15 significant digits (`printf('%.14e')`),
  then half away from zero at the shown decimals, in `DECIMAL`. DuckDB's `round` on a `DOUBLE`
  gives 1.00 for 1.005.
- The integer digits are padded and grouped as text, and the fraction's optional digits are
  trimmed with a regular expression.

## Verification

What says the SQL is right is the answers, not the SQL's text:

- **DAX is held to Power BI.** The conformance suite (`conformance/`) is queries over the
  models of `conformance/models/` with their data (how many, and how many match, on the site). Power BI's own answers are its goldens, asked over XMLA by the `Oracle`
  workflow and never written by hand. On every push each query is compiled, run on DuckDB, and
  its rows compared with Power BI's: it matches or it does not, and one that does not fails the
  run. No list excuses a query.
- **SQL over the datasets is held to Power BI too**: Apache Ossie's query compliance cases, its
  wide table cases that answer rows, and the view expander's grid of about 2,700 queries, each
  as the DAX the SQL front end writes, are queries of the suite (models `scott`, `retail`,
  `stores`; `conformance/tools/ossie/build.mjs`). Ossie's YAML is a model format dax-sql reads;
  Power BI is the reference. The wide table cases that raise an error are held to Ossie's codes
  (`ossie-query.yml`).
- **Each commit is held to the speed of the one before** (`bench.mjs`, `perf.yml`).
- **The SQL is measured against SQL written by hand** (`conformance/engines/hand`): for every tpcds
  query Power BI answers (916 of 925), DuckDB SQL as an engineer who knows the data would write it, one
  file per query, its answers held to Power BI's like an engine's (`conformance.yml`). At a TPC-DS
  scale factor (`scale.yml`) each runs beside dax-sql's SQL on the same DuckDB file. It is not a
  target to match, only a way to find very bad queries: the comparison lists those whose SQL takes
  five times the hand's or more (and half a second longer).
- **Bad SQL is found without a reference too** (`scale.yml`), two ways. Each query's run on
  DuckDB is profiled: an operator producing twice the rows of the largest table read multiplies
  rows (a cross product, a nested loop), listed when the query takes half a second or more. And each query is
  run at a tenth of the scale factor by the same commit: a sound query takes about ten times as
  long on ten times the data, and those that take fifteen times or more are listed.
- **Unit tests** hold the SQL's shape, the errors, the parser, the T-SQL dialect's text and the
  SQL front end (`npm test`).

A bug found is a probe first: a query in the suite, answered by the Oracle, then the fix.

## Reference

What the README leaves out: the API, what the compiler does, and how.

### The model

`createCompiler` takes dax-sql's model object, which is no file format. Table names and measure
names must each be unique across the model, and column names within a table. A duplicate,
including one differing only in case, is a `SEMANTIC` error. Each model holds:

- `tables`: `{ name, source: { schema, entity }, dax, hidden, dataCategory, columns,
  measures, calculationGroup }`. A table has a `source` (a table of the lakehouse; its name
  by default) or `dax` (a calculated table).
  - `columns`: `{ name, type, source, dax, key, nullable, dataCategory, fieldParameter, sortBy,
    extendedProperties }`.
    `type` is one of `string int double decimal datetime bool variant`. `source` is the
    stored column (its name by default) and `dax` a calculated column's expression.
  - `measures`: `{ name, dax, formatString, sql }`; `sql`, optional, the SQL of the Ossie
    metric the measure was read from, whose rules a query over the datasets follows (its
    `COUNT` is 0 over no rows, `NULLIF(COUNT(..), 0)` is not).
  - `calculationGroup`: `{ precedence, items: [{ name, ordinal, dax, formatString }],
    multipleOrEmpty, noSelection }`.
- `relationships`: `{ name, from: { table, column }, to: { table, column }, active,
  crossFilter, fromCardinality, toCardinality, assumeIntegrity, securityFilter }`. The
  defaults are active, `single`, many to one, no assumption and `single`.
- `roles`: `{ name, filters: [{ table, dax }], hidden: [{ table, column }] }`; `hidden` is
  object-level security, a whole table when `column` is left out.
- What only the INFO functions read: the model's `compatibilityLevel` and
  `discourageImplicitMeasures`, a table's `partition` (its name), a column's `sortBy` (a column of
  its table) and `extendedProperties` (`[{ name, type: json|string, value }]`), a role's
  `modelPermission` and `description`.

Only a name, a measure's `dax` and a relationship's ends are required. `src/model.js` says
the same at its top.

A file is read into a model object by a reader in `formats/`, exported as `dax-sql/formats/tmsl.js`,
`dax-sql/formats/tmdl.js` and `dax-sql/formats/ossie.js`. The compiler never imports them.

- `formats/model.js`: `readModel(path, text | files, { parseYaml, catalog, columnsOf, as })` is the one reader a host
  needs: `{ bim, skipped }`, the TMSL of a model's file, or of a folder of them (`{ path: text }`),
  by the format its path says (`.bim` TMSL, `.tmdl` TMDL, `.yaml` / `.yml` Apache Ossie). A folder
  is TMDL when it holds `.tmdl` files, else Ossie's `.yaml` files merged as Fabric merges a
  semantic view's. A UTF-8 BOM is dropped. YAML is parsed by the caller's `parseYaml` (needed for
  Ossie only: dax-sql has no dependencies). `skipped` is what `ossieToTmsl` left out; a model
  whose metrics were all left out is refused (not with `as: 'fabric'`). Every error is `INPUT`, naming the file (one file
  of a Power BI project's folder, not a model; YAML with no datasets). A path of another
  extension is read as its text says.
- `modelFiles(paths)`: which files of a folder `readModel` reads, given its files' paths: its
  `.tmdl` files, else its `.yaml` files, in the order given, `[]` for a folder it refuses. A host
  reads only those (not a PBIP's `.pbism` or `diagramLayout.json`, not the rest of a lakehouse's
  Files) and gives them to `readModel`, which picks them by the same rule.
- `formatOf(path, text)`: a model file's format from its path and text, nothing parsed (a host
  sniffs before it reads): `'tmsl'` (a `.bim`, or JSON with a `model`), `'ossie'` (YAML with a
  top-level `datasets:` and `version:`), `'tmdl'` (a whole model: `createOrReplace`, `database`
  or `model`, and its tables), or `null`: no model (a dbt `schema.yml`, one table of a project).

- `formats/tmsl.js`: `tmslToModel(bim)` reads a TMSL model (`model.bim`, the JSON of Power BI
  and Analysis Services). For a host, from the TMSL alone (each takes the document or its model):
  - `directLakeTables(bim)`: where a Direct Lake model's tables are in OneLake, a `Map` by
    lower-cased table name of `{ workspace, item, schema, entity }` for a partition reading a
    shared expression whose `AzureStorage.DataLake` URL names the lakehouse by GUIDs (`schema`
    `dbo` and `entity` the table's name unless the partition says), or `{ item, schema, entity,
    inWorkspace: true }` for one with no expression whose schema is `item.schema` (an Ossie
    `source` of `item.schema.table`), the item of that name in the model's workspace; or
    `{ workspace, endpoint, schema, entity, viaSqlEndpoint: true }` for a Direct Lake partition
    (its mode, else the model's `defaultMode`) reading a shared expression `Sql.Database` of a
    Fabric SQL endpoint: the workspace (the host's second label, a GUID's bytes in base32) and the
    endpoint by GUIDs, the item behind it Fabric's to say; an Import or DirectQuery one is not
    listed;
  - `unplacedTables(bim)`: the entity tables nothing places (no expression, no `item.schema`),
    `{ schema, entity }` by lower-cased name, such as a semantic view's `dbo.sales` read with no
    `catalog`: the lakehouse that holds them is the host's to ask;
  - `storageMode(bim)`: `directlake`, `import`, `directquery`, `dual` or `composite`, from the
    partitions' `mode` and the model's `defaultMode` (no mode: import; a calculated table or
    calculation group does not count).
- `formats/tmdl.js`: `tmdlToModel(text)` reads a TMDL model, through `tmdlToTmsl(text)`, which
  returns it as TMSL. `text` is one file (the whole model, inside a `createOrReplace` script or
  not, as Fabric publishes a semantic view) or a folder's files (a PBIP's `definition/`: their
  texts as an array, or `{ path: text }`). It reads tables, columns, measures and their
  annotations, partitions, calculation groups, relationships, roles (filters and object-level
  security), expressions, perspectives and cultures (their translations); lineage tags are left out.
  `tmslToTmdl(bim)` goes the other way: one file, a script as Fabric publishes a semantic view,
  or with `{ folder: true }` a PBIP's `definition/` as `{ path: text }` (`database.tmdl`,
  `model.tmdl`, `tables/<name>.tmdl`, `relationships.tmdl`, `expressions.tmdl`, `roles/<name>.tmdl`):
  what `tmdlToTmsl` reads back as the same model, the model's properties and shared expressions
  (a Direct Lake model's source) included.
- `formats/ossie.js` reads an [Apache Ossie](https://github.com/apache/ossie) model and goes
  both ways between it and TMSL. `ossieToModel(doc)`, `tmslToOssie(bim)` and `ossieToTmsl(doc)`
  take parsed objects, so the YAML is the caller's to parse. A document is of a version `OSSIE.reads`
  holds (`0.3.0.dev0`, the spec's, and `0.2.0.dev0`, the draft before); another is an `INPUT` error
  (OSI 0.1.1, the release candidate of May 2026, is an earlier shape: a list of `semantic_model`).
  Ossie has no release since: dax-sql reads the spec of its main, checked every day (`ossie.yml`,
  which lists the core-spec commits since `OSSIE.commit`). `ossieToTmsl` and `ossieToModel` also
  take a folder of them, `{ 'path.yaml': doc }` (a Fabric semantic view's `Context/Semantic
  Views/<view>/`), merged as Fabric merges on publish: only the `.yaml` files; each with its
  `version` and `name`; the lists (`datasets`, `relationships`, `metrics`, the extensions)
  concatenated; a dataset, relationship or metric (a metric by its name in any case) defined
  once across the files; one description. Anything else is an `INPUT` error naming the files.
  What a Fabric semantic view leaves to the platform, the host gives `ossieToTmsl` (and
  `readModel`): `catalog`, the lakehouse a source named `schema.table` alone (or `table`, schema
  `dbo`) is read in, when no Direct Lake expression reads it (its schema becomes
  `"catalog"."schema"`); and `columnsOf({ dataset, source })`, the columns of a dataset that lists
  no fields, `[{ name, type }]` in the engine's type names (`BIGINT`, `DECIMAL(18,2)`, `TIMESTAMP
  WITH TIME ZONE`…, read by `tmslType(type)`; struct, list, map, binary and the like left out and
  said to `onSkip`), or null when not known. With none, such a table has its key and relationship
  columns as text, so the model holds. `columnsOf` is called as the document is read:
  `ossieSources(doc, { catalog })` lists the `{ dataset, source, catalog, schema, entity }` it will
  be asked, for the host to read first: where each table is as `ossieToTmsl` places it, each name
  unquoted (a source named in full gives its catalog; else `catalog` for one no Direct Lake
  expression reads; else `null`, the host's to say).
  With `as: 'fabric'` (`ossieToTmsl`, `ossieSources`, `readModel`), a Fabric semantic view's folder is
  read as the model Fabric's Publish makes of it, leniently. Its files are of version `0.2.0.dev0`
  (what Publish reads) or `0.3.0.dev0`, any other an `INPUT` error naming the file. What Publish
  refuses but a model can do without is left out and said to `onSkip({ kind, name, file, path, why })`
  (`path` where it is in that file's document, `['datasets', 2, 'source']`): a
  dataset, relationship or metric named a second time in any case (the first kept), a dataset whose
  `source` is not `schema.table`, a relationship of more than one column a side or to a dataset
  left out, a metric named as a dataset or with no DAX dialect, a dataset's own metrics. Each
  dataset is a Direct Lake table of `catalog` with the columns `columnsOf` gives (required; none
  is an `INPUT` error naming the dataset and its source), its fields not read; every relationship
  is active; the DAX metrics are in a table of their own, `Metrics`, as Fabric's model has them.
  `fabricRefusals(folder | doc)` lists everything Publish refuses in a view, `[{ file, path, why }]`,
  those that change no model too (so a host marks those lines of its YAML): a version other than
  `OSSIE.publish.version`, an empty `datasets` or `dialects` list, a dialect name Publish does not
  know, any `nonportable_extensions`, a relationship's description, besides the parts `as:
  'fabric'` leaves out.
  A column is a field whose `sql` is
  its source column; a measure is a metric of the dataset it reads, in Ossie's portable SQL
  when it says the same there (`formats/ossie-sql.js`: SUM, AVERAGE, COUNTROWS, DIVIDE, ... over
  one table, BLANK as NULL), and in the DAX dialect when not. Where DAX rounds a fixed decimal
  to four places (`AVERAGE` of one, one divided by a number or times a decimal number), the SQL
  says so: `ROUND(AVG(x), 4)`, `ROUND(SUM(x) / 12, 4)`; back, SQL's own decimals are not rounded
  (`AVG(x)` is the average of `x` as doubles, `SUM(x) / 12` divides a double), and those
  `ROUND(.., 4)` read as DAX's fixed decimal again. A measure made only of measures
  that are such metrics, a ratio of two tables' measures say, is the model's own metric, each of
  them `AGG(dataset.metric)`. Back, a metric or a field in that
  SQL reads as DAX, so a model another tool wrote in SQL opens too. As an extension to
  portable Ossie SQL, an aggregate's `FILTER (WHERE ...)` in a semantic view metric can
  read a dimension through `RELATED` from the aggregate's input rows. It filters only that
  aggregate. Layer 3 still requires the predicate and arguments to read the same dataset.
  Portable windows are inline. A single `ROWS n PRECEDING` bound ends at the current row;
  an offset needs a direction even when the window function ignores the frame.
  A metric or a field with no
  DAX and no SQL dax-sql reads (another engine's dialect alone, say) is left out, not the model
  refused: `ossieToTmsl(doc, { onSkip })` calls `onSkip({ kind, name, dataset, why })` for each. Such a measure keeps, in an
  `Ossie` annotation, its SQL, the DAX it read as and where it was (a dataset, or the model's
  own `metrics`): `tmslToOssie` puts it back there, as that SQL while its DAX is unchanged (SQL's
  `COUNT` is 0 over no rows, DAX's `COUNTA` blank: the DAX is close, the SQL is what was
  written). A measure changed in Power BI since is translated afresh. The `POWER_BI` extension
  (`nonportable_extensions`, its `data` an object; a file of the spec before, with
  `custom_extensions` and a JSON string, reads the same) keeps only what Ossie has no place for and something needs: what changes an answer
  (a relationship's filter direction, a date table, a calculation group, roles, ...), the
  Direct Lake expression, and what a user sees (hidden, format strings, folders, hierarchies).
  `ossieToTmsl(tmslToOssie(bim))` answers every query as the bim does; it is not the bim.
  `tmslToOssie(bim, name, { source })` takes a table's full name from the caller (a catalog's,
  such as `lakehouse.schema.table`, as Fabric's SQL endpoint names a table): it is the dataset's `source`, and the partition
  and the expression it read are not kept.
- `formats/ossie-wide.js` takes a query of Ossie's Wide Table Query Interface (Layer 3,
  `core-spec/wide_table_semantics.md`): JSON of `dimensions`, `metrics` and a `filter`, each a
  reference or `{ field | metric, alias }`. `compileWide(doc, query, options)` returns `{ sql,
  layer2 }`: the engine's SQL, and the Layer 2 query it means, which `wideToSql(doc, query)` gives
  alone (with the model and the measures its lowering adds). The query is checked in the order of
  the spec's Section 8, and an error is a `DaxError` whose message starts with that code
  (`E_NO_PATH: ...`; `wide` holds it). Then Section 5's lowering: a metric's components (a
  dataset's metric is one; each aggregate of a model's metric is one, a measure the lowering adds
  to the dataset it reads), one branch for each home dataset, joined along its one path (many to
  one, `LEFT JOIN`) to the dimensions' and the filter's datasets, the filter in each branch, and
  the branches' keys stitched with each missing component its value over no rows (`COUNT` 0). A
  query with no metric is grouped from its anchor. `sqlToWide(doc, sql)` goes the other way, for a
  SQL query over the model: `{ query }`, the Layer 3 JSON it stands for (its columns as
  `dimensions`, its `AGG(measure)`s as `metrics`, its `WHERE` as `filter`), or `{ why }` it has
  none (an `ORDER BY`, `HAVING`, `ROLLUP` or `FETCH`; a `WHERE` on two datasets; an expression
  over measures; a query Section 8 rejects). The site's playground shows it beside the DAX.

### Contract

The API is strict and the implementation is free. Better SQL is never finished: the SQL, the
plan and its passes change in any commit, and nothing a caller may rely on changes with them. A
change to the contract is a version of its own, with its clients (the DuckDB extension and
OneLake Studio) updated in the same step. `test/api.test.js` holds it.

What a caller may rely on:

- **Files.** `src/index.js` (the package's `.`) and `formats/{tmsl,tmdl,ossie,ossie-wide,model}.js`. What a
  host loads as files is `src/**/*.js` and `formats/{tmsl,tmdl,ossie,ossie-sql,model}.js`: static ESM,
  relative imports only, no Node built-in (QuickJS and the browser load them).
- **Calls and their options**, as below. An option a call does not take, or a value of the wrong
  kind, is a `DaxError` with code `INPUT`: no option is read that is not here.
- **Results**: their shapes as below, the type names `int`, `double`, `decimal`, `string`,
  `datetime`, `bool`, `variant` and `blank` (a value always blank: `BLANK()` alone), and the error
  codes.
- **The SQL**: one `SELECT` in the compiler's dialect, with no `;`, that its engine runs as a
  subquery (and under its `EXPLAIN`), the same for the same input.
- **The dialects**: `duckdb`, `tsql`, `polars` and `sparksql`, each with the same API and Power
  BI's answers on its engine. DuckDB comes first; the others are supported.
- **The Ossie read**: `OSSIE` (`formats/ossie.js`) says it: `version` (the spec's, which
  `tmslToOssie` writes), `commit` (the apache/ossie commit last checked against), `reads` (the
  versions read; another is an `INPUT` error), `fabric` (a Fabric semantic view's, `as: 'fabric'`)
  `dialects.reads` / `dialects.writes` (the expression dialects evaluated and written; one in
  another dialect is kept as written), `dialects.standard` (the spec's own SQL, `OSSIE_SQL_2026`)
  and `publish` (what Fabric's Publish reads: its `version`, the `dialects` names it knows and
  those it publishes, `reads`; it leaves the others out, and any other name refuses the view). The
  values move with the spec and Fabric; the keys are contract.
- **The answers**: Power BI's, blanks as DAX has them; and the SQL a `SELECT` over the model may
  be written in ([SQL](#sql)).
- **The model as a host lists it**: `describe()` and `dimensionsOf(measure)`.

What is not part of it, and changes freely: the SQL's text in every dialect (its aliases, CTEs,
joins, casts); the query plan and the passes; what `plan`, `explain` and `substrait` give (for
reading, not for relying on); an error's wording (its code is the contract); `compiler.model` and
every other object of the compiler's own; the hooks of `Dialect` (a subclass is a caller's own
risk); which file under `src/` holds what.

### API

```js
import { createCompiler } from 'dax-sql';
import { tmslToModel } from 'dax-sql/formats/tmsl.js';   // or formats/ossie.js for Apache Ossie

const model = tmslToModel(JSON.parse(bimText));           // a model.bim
const dax = createCompiler(model, { tableSource: t => `read_parquet('data/${t.name}.parquet')` });

const { sql, columns } = dax.compile(`
  EVALUATE
  SUMMARIZECOLUMNS('Date'[Year], "Sales", [Sales Amount])
  ORDER BY 'Date'[Year]`);
// sql: one SELECT for the engine; columns: [{ name: 'Year', type: 'int', ... }, { name: 'Sales', ... }]
```

`createCompiler(model, options)` returns:

- `compile(dax)`: one `EVALUATE` returns `{ sql, columns }`. It throws a `DaxError` when the
  query has several `EVALUATE`s.
  It also takes a SQL `SELECT` (or `WITH … SELECT`) over the model ([SQL](#sql)).
- `compileAll(dax)`: every `EVALUATE` of the query, in order. The same text is compiled once
  and then cached.
- `isDax(text)`: whether a text starts with `DEFINE` or `EVALUATE`.
- `isSql(text)`: whether a text starts with `SELECT`.
- `nameParts(name)` (exported by `src/index.js`): a dotted SQL name as its names, split at the
  dots outside `"quotes"`, each unquoted (`"Sales WS".model` is `['Sales WS', 'model']`), as
  dax-sql reads a view's or a model's name.
- `sqlToDax(sql)`: the DAX query a `SELECT` stands for, `{ dax, limit, offset }`.
- `compileStatement(text, name = 'model')`: any SQL of the engine in which a `SELECT` over the
  model is a relation in parentheses, `{ sql, relations: [{ text, dax, sql }] }` ([SQL](#sql)).
  `statementRelations(text, name, aliases)` is the same before they are put in place (semantic
  views put several models' in one statement), with `text`, the statement its positions are of
  (its `?` numbered).
- `fieldParameters()`: the model's field parameters, each with its fields in order.
- `expandFieldParameter(table, labels)`: the fields a selection of a field parameter stands
  for (all of them without `labels`), each `{ label, ref, order, kind, name, tableName }`.
  Power BI resolves a field parameter before it writes the query, so a caller does the same:
  it puts these columns or measures in the query where the parameter goes.
- `explain(query)`: the query plan ([The query plan](#the-query-plan)) drawn as a tree, one
  per `EVALUATE`; `plan(query)` is the plan itself (`src/plan.js` says its nodes), and
  `planSql(query)` its SQL, `{ sql, columns }` as `compile` gives; `planSqlAll(query)` each
  `EVALUATE`'s, in order, as `compileAll` gives. Each takes a SQL `SELECT`
  over the model too; `plan` and `explain` take `{ optimize: false }` for the plan before the
  passes (which has no SQL), each `{ optimize: true }` for the one the optimizer's own passes make.
- `orphanCheck()`: the statement that answers the `orphans` option for every relationship,
  `{ sql, rels }`. `sql` is one `SELECT` of one row, in the compiler's dialect and with its
  `tableSource`, with a boolean for each entry of `rels` (`true`: that relationship's many
  side holds a key its one side lacks, NULL and empty included). `rels` are what `orphans`
  receives, `{ key, name, many, one }`, so a caller keys its answers by `rel.key`. It reads the
  tables without row-level security, as the blank row's own test does. A relationship on a
  calculated column is not listed (its test stays in the SQL).
- `trailingSpacesCheck()`: the statement that answers the `trailingSpaces` option,
  `{ sql, columns }`: one `SELECT` of one row with a boolean for each text
  and date column of the model's stored tables (`{ key, table, column }`, what `trailingSpaces`
  receives), `true` where a text is past 32,764 characters or a date before 1899-12-30. In the
  compiler's dialect, without row-level security.
- `factsCheck()`: both checks in one statement, read as plain data: `{ sql, read(row), tables }`.
  `sql` is one `SELECT` of one row answering both (each table's scans shared where the engine can):
  the orphans tests with keys read as `orphanCheck`'s, the trailing spaces tests of the values as
  stored. `read(row)` takes that row, an array or an object by column, of booleans or `'true'` /
  `'false'` text, and gives the facts, `{ orphans: { [rel.key]: bool }, trailingSpaces:
  { [column.key]: bool } }`, a key for each fact checked and answered (a value of neither kind is
  no answer: tested in the SQL), which the `facts` option takes. When a relationship has orphans,
  `orphanSample: { [rel.key]: [keys] }` too: up to 5 of the keys its one side lacks, as text, so a
  host can test those alone against a new one side (the `facts` option ignores it). Where a
  relationship checked is of text keys, `mixedCase: { [rel.key]: bool }` too, and in `tables` (not on
  T-SQL); `only` with that key asks for both of its facts. A text column's
  answer is true also when it holds a value past 32,764 characters (read cut to it, as Direct Lake
  loads it). `tables` says the tables each answer reads, `{ orphans: { [key]: [tables] },
  trailingSpaces: { [key]: [table] } }`, so a host ties the facts to the snapshots it read.
  `factsCheck({ tables })` checks only the facts that read nothing but those model tables (the
  ones a host vouches for, such as its pinned snapshots), names in any case; a name the model
  lacks is an `INPUT` error. `factsCheck({ only: [keys] })` checks only the facts named (keys of
  `tables`), for a host that knows which may have changed; a key the model has no fact of is an
  `INPUT` error. When none is left, `sql` is `null` and `read` gives no answer.
  The incremental form (#40), `factsCheck({ previous, changes, rowsAdded })`: `previous` the last
  answers, `changes` what happened to each table since (`'same'`, `'appended'`: rows only added,
  which `rowsAdded(table)` names as a relation; `'kept'`: rewritten with every row it had;
  `'other'`, also for a table not listed), and `{ settled, sql, tables, added, read }` back:
  `settled` the answers that hold without reading anything, `sql` one statement for the rest
  (`null` when none is left), `added` the facts it checks on a table's added rows only, `read(row)`
  the new answers merged with the settled ones. An answer of orphans holds when the many side kept
  its rows and the one side is the same; one of none when the one side kept its rows and the many
  side is the same, and with the many side appended only its added rows are checked; a text
  column's true holds when its table kept its rows, its false when the table is the same, and with
  the table appended only its added rows are checked; a mixed case's true holds when both sides kept
  their rows, its false when both are the same, and with the many side alone appended only its added
  rows are checked; anything else is checked again. Which tables
  changed, and how, is the host's to say.
  dax-sql runs nothing: the host runs `sql`, and keeps the facts with the view.
- `describe()`: the model as a host lists it, `{ name, description, aiContext, tables: [{ name, hidden, description, aiContext, autoDate,
  columns: [{ name, type, calculated, expression, nullable, unique, hidden, description, aiContext,
  formatString, displayFolder }] }], measures: [{ name, table, expression, formatString, type,
  hidden, description, aiContext, displayFolder }], relationships: [{ name, from: { table, column }, to:
  { table, column }, fromCardinality, toCardinality, crossFilter, active }] }`, a measure's
  `type` the one `compile` gives it alone (`variant` when it cannot be compiled); `autoDate` a
  Power BI auto date/time table (its annotation, else its `LocalDateTable_<guid>` /
  `DateTableTemplate_<guid>` name); the model's `name` the document's (TMSL's, a TMDL database's,
  an Ossie document's), its `description` and its `aiContext` (an Ossie document's `ai_context`
  string or object, on the model, dataset, field or metric), each `null` when absent; a relationship's
  cardinalities `many` or `one`, `crossFilter` `single` or `both`, a table's to itself not
  active. `dimensionsOf(measure)`: the tables whose filters reach the measure's, as
  `describe()` lists them (`SHOW SEMANTIC DIMENSIONS … FOR METRIC`).
- `plan`, `explain`, `planSql`, `planSqlAll` take `{ optimize, correlated, unnest }`; `substrait` also
  `{ inline, tableName, tableSchema }`. `unnest` and `correlated` are from when each was a plan of its
  own: they give the one there is with no option, which `compile` writes its SQL from.
- `model`: the model as read; `dialect`: the dialect it writes (neither is the contract: read
  `describe()`).

The package also exports `DaxError`, `Model`, the dialects (`Dialect`, `DuckDBDialect`,
`TSqlDialect`), the parsers (`parseQuery`, `parseExpression`, `parseSql`) and
`modelRelations` (where a statement's model queries are).

`createViews()` keeps **semantic views**: models a SQL engine's users name in their SQL, with
the statements that make, drop and list them. It is engine-neutral: where a view is stored and
how its file is read are the host's (a DuckDB extension keeps them in a table, an editor in its
settings), so every host speaks the same statements.

A view is named in full or in part: `sales` reaches `db.schema.sales` while it's the only one of that name. A view
of the schema `main` is reached with `main` written too (`main.sales`, `memory.main.sales`).
Two databases may each have a `schema.sales`. When both are open, `DROP` and `REFRESH` return
the database-qualified name so the host acts on the right view.
`createViews({ fullNames: true })` is for a host whose names are a contract: a statement reaches a view only
by `db.schema.name`, and a shorter name goes to the engine as written.

```sql
CREATE [OR REPLACE] SEMANTIC VIEW [IF NOT EXISTS] [db.][schema.]sales FROM '<path>';
DROP SEMANTIC VIEW [IF EXISTS] sales;
SHOW SEMANTIC VIEWS;
SHOW SEMANTIC DIMENSIONS IN sales [FOR METRIC m];   -- FOR METRIC: the columns that filter m
SHOW SEMANTIC METRICS IN sales;
DESCRIBE sales;                                    -- DuckDB's six columns
DESCRIBE | DESC SEMANTIC VIEW sales;               -- view and members, an error when there is no such view
REFRESH SEMANTIC VIEW sales;                       -- for the host: it reads the data again
SELECT * FROM (SHOW SEMANTIC METRICS IN sales) WHERE ...;   -- each one reads as a subquery
```

`DESCRIBE SEMANTIC VIEW` adds one row for the registered view (`extra = 'view'`) before the
ordinary `column` and `measure` rows. After the six `DESCRIBE` columns it returns `database_name`,
`schema_name`, `view_name`, `table_name`, `name`, `format_string`, `hidden`, `comment`, `ai_context`
(JSON text as in `SHOW`) and `sql_reference`. The latter is ready to use in `FROM` for a view,
or `SELECT` for a member: identifiers are quoted, ambiguous columns qualified, measures wrapped
in `AGG`. The view reference keeps the qualification used in the command.

- `define(name, model, { path, db, schema, mode, tablesFrom, columns, error, ...options })`: a view
  of a model (the readers in `formats/` make one), compiled with `createCompiler(model, options)`.
  `mode` is `create` (an error if the name is taken), `replace`, `if_not_exists`, or `restore`: a
  view a host stored, defined again when it is opened. Restored, a view whose model does not read
  (or whose `error` says why it could not be read) is kept with that error: listed by `SHOW SEMANTIC
  VIEWS`, and every statement that reads it (a query, `SHOW … IN`, `DESCRIBE`) fails with `INPUT`
  `semantic view <name>: <error>`; `drop` and `replace` work on it as on any. `columns`: its values
  of the host's own columns.
- `createViews({ fullNames, db, dialect, viewColumns })`: `db`, the database a view is defined in
  by default (`memory` without), and under `fullNames` the one a name of one part fewer than
  `db.schema.name` is read in (`ws.model` as `onelake.ws.model`); `dialect` as `createCompiler` takes it, for
  the views' queries and the statements that list them; `viewColumns`, `[[name, SQL type]]`, a
  host's own columns of `SHOW SEMANTIC VIEWS` after the built-in columns (the DuckDB extension's
  `data_as_of`), nested too, NULL where a view has no value.
- `annotate(name, values)`: a view's values of the host's columns, changed after `define` (those
  given replace theirs; the compiler is not built again).
- `drop(name, { ifExists })`, `get(name)`, `list()`.
- `names(sql, { match })`: the names a text's statements read views by, from the tokenizer
  `rewrite` reads them with (comments, strings and quoted names as SQL has them): a relation's
  after `FROM` or `JOIN`, and those `SHOW … IN`, `DESCRIBE [SEMANTIC VIEW]` and `REFRESH SEMANTIC
  VIEW` name. Each once, `{ parts, view }` (`view`: a defined view is that name), those
  `match(parts)` keeps: a host that defines a view when a statement names one defines those, then
  calls `rewrite`.
- `rewrite(sql)`: `null` when nothing in the text is a view's; otherwise one entry per statement:
  `{ create: { db, schema, name, path, mode, exists } }`, `{ drop: { name, ifExists, exists } }`
  or `{ refresh: { name, exists } }` (the name in full; `exists`: whether a view of it is
  defined), which the host carries out (it reads the file and calls `define`, forgets the view
  and calls `drop`, or reads the data again and defines the view anew): whether a missing or
  present view is an error is the host's call, as `define` and `drop` throw `CATALOG` for it and
  `rewrite` does not. `CREATE OR REPLACE ... IF NOT EXISTS` is a `SYNTAX` error. Or
  `{ sql }` to run. In `sql`, each model query is compiled in place (`compileStatement`) and each
  `SHOW SEMANTIC …` or `DESCRIBE <view>` is its rows, as a `SELECT` over `VALUES`.
- The `SHOW SEMANTIC DIMENSIONS` and `METRICS` columns are `database_name, schema_name,
  view_name, table_name, name, data_type, expression, format_string, hidden, comment, ai_context`;
  `SHOW SEMANTIC VIEWS` gives `database_name, schema_name, view_name, path, tables_from, comment,
  ai_context` (`ai_context` as JSON-encoded `VARCHAR`, `NULL` when absent, usable directly with
  DuckDB's JSON operators without requiring the `json` extension to inspect views), then the
  host's `viewColumns`;
  `DESCRIBE` gives DuckDB's `column_name, column_type, null, key, default, extra`, with `extra`
  `column` or `measure`.
- Errors are `DaxError`: `SYNTAX` for a statement that does not read, `CATALOG` for a view that
  is missing or already there.

| Option | |
|---|---|
| `tableSource` | `(table, fallback) => SQL` naming a model table's rows, or `undefined` / `null` for the default: its partition's entity, `"schema"."entity"`, a schema of a path (`"lh"."dbo"`, `lh.dbo`) a name each (a host places only the tables it reads itself). `fallback` is that default's SQL, quoted as the dialect quotes, for a host to wrap or qualify (`"shop".${fallback}`: a view's tables in another database). Anything else is an `INPUT` error. |
| `dialect` | `'duckdb'` (default), `'tsql'` (the Fabric SQL endpoint and Warehouse; see T-SQL below), `'polars'` (Polars SQL; see below), `'sparksql'` (Spark SQL, tested on LakeSail Sail; see below), or an instance of a `Dialect` subclass. |
| `columnNames` | `'short'` (default): the column's or the expression's name. `'dax'`: `Table[Column]`, `[Measure]`. An explicit name in `SELECTCOLUMNS` or `ADDCOLUMNS` gives `[Name]` even when the column keeps its source lineage. |
| `castOutput` | `true` (default): whole numbers as `BIGINT`, other numbers as `DOUBLE`. Or an object, by the column's type (`int`, `double`, `decimal`, `datetime`, `string`, `bool`), of a function of its SQL: `{ int: s => \`CAST(${s} AS INTEGER)\` }`; a type it leaves out is not cast. |
| `assumeIntegrity` | `true`: every relationship relies on referential integrity, so a dimension key is read off the fact's foreign key without a join. TMSL's `relyOnReferentialIntegrity` is DirectQuery's and is not read this way: an import model has the blank row whatever it says. It also leaves out DAX's blank row (no check of the facts for keys a dimension lacks). |
| `mixedCase` | a function of a relationship, as `orphans` takes: `false`, no key on one side is a key on the other only by ignoring the case of its letters (`abc` and `ABC`), so its text keys are joined as stored, which is faster and gives the same answer; `true` or `undefined`, joined whatever their case, as Power BI does. `factsCheck()` answers it. Not read on T-SQL. |
| `trailingSpaces` | a function of a text column, `({ key, table, column }) => true`: the column holds a value past 32,764 characters (as the data holds it now), so it is read cut there, as Direct Lake reads it (its trailing spaces are kept, as Direct Lake keeps them). The others, and every column without the option, are read as stored. `trailingSpacesCheck()` writes the statement that answers it. |
| `semantics` | `directlake` (default) or `import`. Import checks for a missing key before adding a dimension's blank row, including inactive relationships. Without `orphans` the check runs with the SQL. It also trims trailing spaces on physical text columns and uses the Import text limit (32,766). Import can page stored rows with `TOPNSKIP` (one sort column, no tie extension, generated blank added afterwards). Classic time intelligence rejects a date column containing year 9999 even if filtered out. Choose explicitly; only pass `storageMode(bim)` for these two modes. |
| `orphans` | A function of a relationship, `(rel) => true, false or undefined`, rel `{ name, many: { table, column }, one: { table, column } }`. With Import semantics `true` means a missing key exists, `false` means none, `undefined` checks at execution. Refresh supplied facts on every data change. In Direct Lake this is an optimization only and does not decide the blank row. |
| `tableRows` | `(table) => number or undefined`: about how many rows a model table holds. A hint for speed that changes no answer: a fact is not grouped by a key almost as fine as its own rows. A table whose key the model declares (Ossie's `primary_key`, of one column or several) needs no hint for a grouping by that key. |
| `user` | The value of `USERNAME()` and `USERPRINCIPALNAME()` (`CUSTOMDATA()` is blank: no connection sets custom data). |
| `userObjectId` | The value of `USEROBJECTID()`: the caller's Entra ID object id. |
| `roles` | A role name, or several: row-level security, each table keeping the rows that at least one of the roles keeps; and object-level security, a table or column hidden when every role hides it. A hidden object is no name for the query (naming it, a measure that reads it, a measure of a hidden table: an error, as the model lacked it), while the model still reads it: relationships, joins, and calculated columns computed from it, which stay visible. A table result leaves its hidden columns out. Roles that hide objects together with roles that filter rows are an error, as in Power BI; one role can do both. |
| `params` | The values of the query's parameters (`@name`), by name: numbers, text, booleans, `Date`s or `null` (blank). Each compilation reads the current values, even for a repeated query. |
| `facts` | What `factsCheck().read` gives, `{ orphans: { [rel.key]: bool }, trailingSpaces: { [column.key]: bool } }` (its `orphanSample` taken and ignored): and `mixedCase: { [rel.key]: bool }`: the `orphans`, `trailingSpaces` and `mixedCase` options as plain data, which a host stores with a view and compares between runs. Given with one of those functions, an `INPUT` error. |

`compile`, `compileAll` and `compileStatement` take options of one call:

| Option | |
|---|---|
| `probes` | An object or a `Map` of answers by key, empty at first: asks for the keys a filtered dimension keeps, so that the fact is filtered by them with no join. The result then has `probes`, `[{ key, kind: 'keys', type, sql }]`, those not answered yet: the host runs each `sql`, puts its answer under `key` and compiles again. An answer is the list of the keys (`null` a blank), or `{ min, max, hasNull, count }`, or `{ skip: true }`. A value not read whole (a time with an offset from UTC) leaves the query as it is, and so does a blank not ruled out (`hasNull: false`) in a range. The answers are the data's as it is now. |
| `maxKeys` | The longest list of keys written in the SQL (1,000); a longer one is its range, the join kept. |

Errors are `DaxError` with a `code`:

- `SYNTAX`: the text is not DAX. The error gives the line and column.
- `SEMANTIC`: valid DAX that is wrong for this model, such as an unknown column or a column
  with no row context.
- `ERROR`: valid DAX this compiler cannot compile yet: a query that does not work.
- `CATALOG`: a semantic view that is missing or already there.
- `INPUT`: a call the API does not take (an unknown option, a value of the wrong kind).
- `TOO_LARGE`: `substrait(…, { inline: true })` of a plan too large to write out.

It never guesses.

### What it does

**The filter context is DAX's.** The compiler carries the filter context while it compiles,
and gives each aggregate the filters that reach its table.

- **CALCULATE and CALCULATETABLE:**
  - Filter arguments are evaluated in the outer context, then context transition happens, then
    the modifiers, then the filters.
  - A filter replaces the filters on its columns, unless it is wrapped in `KEEPFILTERS`.
  - A filter on a date table's date removes the filters on the rest of that table.
  - A True/False filter (`T[c] > 5`) names the model columns of one table. It cannot use a
    measure or `CALCULATE`, nor a column of an outer row that is not one of the model's (an
    iterator's `[Value]`): DAX rejects these, and `FILTER` over a table is the way to write
    them.
- **Modifiers:** `ALL`, `ALLNOBLANKROW`, `ALLCROSSFILTERED`, `REMOVEFILTERS`, `ALLEXCEPT`,
  `ALLSELECTED`, `USERELATIONSHIP` and `CROSSFILTER`. `ALL` on a table clears its expanded
  table, so `ALL(Sales)` also clears the filters on Sales' dimensions; `ALLNOBLANKROW` is `ALL`
  (no blank row). As a table, `ALLEXCEPT(T, c)` is `ALL` of T's other columns, with no filter
  kept.
- **ALLSELECTED** works with shadow filter contexts, as SQLBI's "definitive guide" describes
  them:
  - An iterator (`SUMX`, `FILTER`, `ADDCOLUMNS`, `SUMMARIZE`, …) is a shadow on the columns it
    iterates, holding the values it iterates over. SUMMARIZECOLUMNS is one on the columns it
    groups by, holding their values under its filters on those columns (the query's and its
    filter tables'): `ALLSELECTED(Product[Product])` is every product under a filter on
    `Product[Category]`, and the products of that category among those listed when a filter
    on `Product[Product]` joins it (auto-exist).
  - `ALLSELECTED()` gives every column a shadow covers the filter of the last shadow covering
    it, and leaves the filters on other columns alone. `ALLSELECTED(table)` does the same for
    the table's columns. `ALLSELECTED(column)` gives the column its last shadow's filter, or
    none.
  - As a table, `ALLSELECTED(table)` is the table's rows in that filter context, less the
    filters on tables outside its expanded table (a filter on Product does not narrow
    `ALLSELECTED(Customer)` over a relationship that filters both ways), and
    `ALLSELECTED(column)` is the column's values under its last shadow only (all of its values
    when there is none).
- **Relationships:**
  - A filter reaches a table through many-to-one relationships, read off the expanded table.
  - It also reaches tables through bidirectional and many-to-many relationships, as
    semi-joins. A many-to-many relationship matches values, a blank meeting a blank: a NULL
    on one side meets a NULL on the other.
  - Relationships can be active or inactive. One-to-one relationships filter both ways.
  - `CROSSFILTER` takes a direction by name or number (0 None, 1 OneWay, 2 Both, 3
    OneWay_RightFiltersLeft, 4 OneWay_LeftFiltersRight). As in DAX, a one-to-one relationship
    takes only None or Both, and the many side of a many-to-one one cannot filter the one side
    alone: both are errors.
  - A table filter (`FILTER(Sales, …)`) filters its expanded table, each row with the related
    rows it reached where it was evaluated: `CALCULATETABLE(Sales, USERELATIONSHIP(...))` as a
    filter keeps a sale only where its ship date's row of Date is its order date's too.
- **Row context:**
  - Iterators create row contexts. In context transition, a date table's date replaces the
    filters on the rest of its table, as a filter argument on it does.
  - A measure is its expression under CALCULATE. Its data type is the one DAX declares for
    the measure, which can be wider than the expression's inline: a measure that is `MAXX` of
    text (or an `IF` over one) is a variant, the same `MAXX` written in the query is text.
    In DuckDB, mixed-kind conditional results and calculation items retain each row's native
    type as `VARIANT`; a numeric branch is not formatted as text. A numeric `IF` of a measure
    in a model with calculation groups can have a fixed-decimal branch whose multiplication or
    division rounds to four places (fixed decimals, below).
  - Context transition turns every row context into filters, one on each column of the row.
  - `EARLIER`, `RELATED` and `RELATEDTABLE` work. `RELATED` follows a relationship whichever
    way `CROSSFILTER` makes it filter, but not one it turns off (`None`).
  - SUMMARIZE's expressions have their group as its rows of the table, a table filter (on the
    expanded table, for a model table's rows), besides its values: a filter that removes or
    replaces a grouping column's keeps the group's rows. `ALLSELECTED`, putting back the
    groups' shadow, widens them to the table's rows that have the group's values in the
    columns it leaves alone (by month and customer under `ALLSELECTED('Date')`, the
    customer's rows of every month). In DuckDB a cluster entering a fact through both regular
    and many-to-many relationships matches its related keys as tuples, not independent sets.
- **Blanks follow DAX's rules:**
  - `BLANK() + 1` is 1, `BLANK() * 2` is blank, `BLANK() = 0` is true and `BLANK() == 0` is
    false.
  - `"x" & BLANK()` is `"x"`.
  - `COUNTROWS` and `DISTINCTCOUNT` of nothing are blank, and `DISTINCTCOUNT` counts a blank
    as a value.
  - `1 / BLANK()` is infinity.
  - `MIN(a, b)` and `MAX(a, b)` compare a blank as 0 (or `""`) and return it: `MAX(-1,
    BLANK())` is blank; of a blank and a value equal to it, the value.
  - `x IN { … }` compares with `==`: a blank member matches only a blank.
  - `COALESCE` of a text and a number is a value of either kind, compared as the first that
    is not blank: `COALESCE([a text measure], 0) > 10` compares 0 where the text is blank.
  - DAX's errors are raised where a value is taken, not before: a text constant that reads as
    no number (`DIVIDE(1, "Total")`) in a branch never taken raises nothing.
  - `RANKX` compares a blank as 0 (or ""): a blank and 0 tie, and `DENSE` counts them as one
    value.
  - `PERCENTILEX.INC/EXC` and `MEDIANX` (`PERCENTILEX.INC` at 0.5) count the blanks among
    the values, first in the order: a rank on a blank is blank, and between a blank and a
    value the blank is 0. `PERCENTILE.INC/EXC` and `MEDIAN` of a column leave its blanks out.
    A `k` out of range (for EXC, outside 1/(n + 1)..n/(n + 1)) is an error.
- **Constant datetimes** are rounded to 300 ticks per second before comparing them or
  subtracting them. A difference uses those ticks, not the microseconds of the SQL timestamp.
  Power BI does not round each row's fractional day addition this way.
- **Fixed decimal numbers** (currency) keep their type as DAX types them: `+` and `-` with a
  whole number or another fixed decimal; `*` by a whole or decimal number; `/` and `DIVIDE`
  by one. A product or quotient is rounded to four places, so an amount spread by shares sums
  the rounded shares. Division works in ten-thousandths as doubles, adding half a unit with
  the quotient's sign before truncating (1.0001 / 2 gives 0.5001). Large counts can lose
  precision even when dividing by one. Use `castOutput: false` to keep the fixed decimal
  rather than casting the final result to a double. Two fixed decimals
  multiplied or divided, or one plus a decimal number, are a decimal number. `AVERAGE(X)` of
  fixed decimals is one, rounded the same way. On DuckDB, addition, subtraction, sums
  and multiplication or conversion by a whole number wrap as a signed 64-bit count of
  ten-thousandths. A sum of fixed sums or differences can wrap once per group.
- **`IF` and `SWITCH` are typed by all their branches**, before anything is evaluated: a
  fixed decimal in one branch and a decimal number in another make a decimal number, also
  where the compiler knows the condition (`ISFILTERED`, `ISINSCOPE`) and keeps one branch
  (`ir.widen`). So `IF([Detailed], SUMX(T, T[Price] * T[Factor]), [Daily] + 0.5)` is a decimal
  number, and `DIVIDE` of it by another number is not rounded to four places, though the
  branch it takes is a fixed decimal. A condition that is a constant (`TRUE()`, `1 = 2`:
  literals, and operators and functions of values on them, with no column, measure, variable
  or parameter) is settled first, as DAX folds it before typing: the `IF` is the branch it
  takes, of that branch's type, and the branches a constant rules out of a `SWITCH` do not
  type it.
- **In a model with calculation groups, a measure's value is a variant**: it has its own
  value's type, row by row, not the measure's one type. An `IF` or `SWITCH` with a branch that
  reads a measure is then the type of the branch it takes, row by row (`kinds` on the value:
  `IF(SUM(Qty) > 0, [Sales Amount], 0.5) / 7` is rounded where it takes the sales, not where
  it takes 0.5), and a sum with a measure of a blank's kind is the other side's (`DIVIDE(2 +
  [Sales Amount], 7)` is 2/7 unrounded where the sales are blank). Branches and sums of values
  written in the query (`IF(.., MAX(T[Amount]), DISTINCTCOUNT(T[Qty]))`), and every measure of
  a model without calculation groups, are of the one type (Power BI: contoso and tpcds probes
  fixed-branch, fixed-if, fixed-mix, fixed-unify, fixed-blank, fixed-format). `MAX(a, b)` and
  `MIN(a, b)` of two kinds sort, in `TOPN` and `ORDER BY`, a whole number before a fixed
  decimal before a decimal number where their values tie; an `IF`'s values tie (contoso
  topn-blank).
- **SUMMARIZECOLUMNS:**
  - Its groups are the key combinations that exist within each table, and every combination
    across tables.
  - A filter table on another table does not limit a table's keys, even when it reaches that
    table: by `Product[Name]` under a filter on `Category[Category]`, every product is a
    group, kept when one of its expressions is not blank. Filter tables on the table's own
    columns do (auto-exist). A filter of the context on columns (`CALCULATETABLE`'s) is the
    same: by `Target[Brand]` under `'Date'[Month Name] = "June"`, every brand of `Target` is
    a group, though `VALUES(Target[Brand])` there has only June's.
  - A group whose expressions are all blank is left out (`IGNORE` excludes an expression from
    that test).
  - Filter tables, `ROLLUPADDISSUBTOTAL`/`ROLLUPGROUP`, and `ISINSCOPE` are supported.
  - A filter table wrapped in `NONVISUAL` filters the groups and the expressions, but is not
    part of the selection: `ALLSELECTED` removes it.
- **Dates as numbers:** a date plus or minus whole days is a date; plus any other number, a
  date and time (`DATE(2024, 1, 1) + 0.5` is noon). A date minus a date is the days between
  them, with the fraction a time makes. DuckDB types this as date/time relative to 1899-12-30;
  multiplication and division use its numeric serial value. Other dialects return the days.
- **TOPN** keeps rows tied with the last one. **ORDER BY** puts blanks first when ascending.
- `DEFINE MEASURE`, `DEFINE VAR`, `DEFINE TABLE` and `DEFINE COLUMN` are supported, as are
  several `EVALUATE`s and lazy `VAR`s. Calculated columns are evaluated per row in an empty
  filter context. A `DEFINE COLUMN` is one for the query: a column of its table while the
  query is compiled (to group by, filter, or clear with `ALL` of the table), computed as the
  model's are, but with the query, so under its row-level security.
- **`START AT`** after `ORDER BY` starts the rows at the given values, compared in the order's
  columns and directions as a whole (the first value first, then the next among ties). The
  values are constants or query parameters (`@name`, from `options.params`).

**The model's features.**

- **Calculated tables** are their expression, evaluated once in an empty filter context and
  without row-level security, as Power BI evaluates them when it refreshes the model. Their
  columns are their own: relationships to and from them work like any table's.
  `CALENDARAUTO` takes the years of the model's dates.
- **Calculation groups:**
  - The item the filter context selects replaces a measure, with `SELECTEDMEASURE()` standing
    for the measure. Item names compare without regard to ASCII case, like other text filters.
    Several groups apply from the highest precedence, outermost.
  - When the selection is only known at run time, the measure has a branch for each item that
    can be selected there. For example, iterating `VALUES` of the group's column under a
    filter of some items has branches for those items only.
  - An item is applied once: under it, measures (those the measure refers to, and those the
    item names) do not get it again. Another item of the group selected inside it does apply
    (sideways recursion), as in a "YOY" item that computes
    `CALCULATE(SELECTEDMEASURE(), 'Time Calc'[Time Calc] = "PY")`.
  - Grouping by the group's column evaluates each item on its row.
  - Only a filter on the group's name column selects an item. One on its ordinal alone
    (grouping by the ordinal, `TREATAS` of ordinals) selects none: the measure is evaluated
    as it is (or the no-selection expression is), while `VALUES` of the group sees the filter.
  - `multipleOrEmptySelectionExpression` and `noSelectionExpression` are used when set. A
    selection of several items without them leaves the measure as it is.
  - `SELECTEDMEASURENAME`, `SELECTEDMEASUREFORMATSTRING` and `ISSELECTEDMEASURE` work.
  - A column aggregated directly (`SUM(Sales[Amount])` in a query) is not a measure, so no
    item applies to it, as in DAX.
- **Field parameters** are calculated tables of `NAMEOF`s; the table works as a table. What a
  selection of one stands for is resolved by `expandFieldParameter`, as Power BI does it
  before the query.
- **Row-level security** (`options.roles`):
  - Each role's table filters keep that table's rows, and reach other tables along
    relationships as other filters do, onward from table to table.
  - A relationship carries them as its security filtering says: from the one side to the
    many side, both ways, or not at all. A many-to-many relationship carries them too.
    Security alone does not filter back over a relationship that filters both ways only for
    the query's filters.
  - With several roles, a table keeps the rows that some role keeps.
  - `ALL` and the other modifiers do not bring back rows that security removes.
  - A `CROSSFILTER` that lets a secured table's rows reach a table a second way (Category
    secured, and Subcategory made to filter Category back) is an error, as in DAX: its join
    paths must form a tree. It is one only where the filter does come back, when the query
    filters the table it comes back from by more than the secured table (the subcategory
    grouped by, say).
  - Calculated tables and the model's calculated columns are computed without security, as at
    refresh. A `DEFINE COLUMN` is computed with the query, under security.

**Functions.**

- **Aggregates and iterators:** `SUM`, `AVERAGE(A)`, `MIN(A)`, `MAX(A)`, `COUNT(A/BLANK)`, `COUNTROWS`,
  `DISTINCTCOUNT(NOBLANK)`, `PRODUCT`, `MEDIAN`, `STDEV.S/P`, `VAR.S/P`, `PERCENTILE.INC/EXC`;
  their X forms; `CONCATENATEX` and `RANKX`.
- **Filter context:** `CALCULATE`, the modifiers above, `ISFILTERED`, `ISCROSSFILTERED`,
  `ISINSCOPE`, `HASONEVALUE`, `HASONEFILTER`, `SELECTEDVALUE`, `FILTERS`, `LOOKUPVALUE`,
  `CONTAINS`, `CONTAINSROW`, `ISEMPTY`, `IN`.
- **Window functions:** `INDEX`, `OFFSET`, `WINDOW` (`ABS` and `REL`), `RANK` (`DENSE` and
  `SKIP`) and `ROWNUMBER`, with `ORDERBY` (and its `ASC BLANKS LAST` kind of order),
  `PARTITIONBY` (columns of the relation: not a related table's, nor one a table function
  added, which DAX rejects), `MATCHBY`, and the blanks argument.
  - The current row is the row of the relation whose columns hold the outer values: those of
    a row context, or the value the filter context fixes a column to (a group, or a context
    transition). RANK finds it as the others do, by all the relation's columns (or the
    `MATCHBY` and `PARTITIONBY` ones), not by the `ORDERBY` columns alone: when more than one
    row of the relation is current, RANK is blank, even if those rows tie in the order.
  - A column with no outer value takes each of its values in the filter context, and the
    result is the union over them, as DAX does it.
  - Without a relation, the relation is `ALLSELECTED` of the `ORDERBY` and `PARTITIONBY`
    columns.
  - For the other functions, ties in `ORDERBY` are broken by the relation's other columns,
    as DAX does. `ROWNUMBER` over rows that are entirely equal numbers them in an arbitrary
    order, where DAX raises an error.
- **Visual calculations:** a `DEFINE TABLE … WITH VISUAL SHAPE` (axes of `GROUP … TOTAL`
  levels, `ORDER BY`, `DENSIFY`) and the `DEFINE COLUMN`s on it (`functions/visual.js`).
  - The table is its rows, with `DENSIFY`'s the cells its axes cross that it lacks; each
    column is added in turn, and the columns come first.
  - In a column, a window function with no relation is over the visual's rows on one axis
    (`ROWS`, `COLUMNS`, the first by default): those in the row's place on the other axes and
    at its level, in the axis's order. A reset narrows them to one parent's: `HIGHESTPARENT`
    or N, the first N groups; `LOWESTPARENT` or -N, the groups down to N above the row's.
    DAX rejects a reset with an `ORDERBY` or a `PARTITIONBY`.
  - `RUNNINGSUM`, `MOVINGAVERAGE`, `PREVIOUS`, `NEXT`, `FIRST` and `LAST` are `WINDOW`,
    `OFFSET` and `INDEX` over those rows; `COLLAPSE` and `COLLAPSEALL` are the value at the
    parent and the grand total; `ISATLEVEL`, whether the row is not a total of a column's
    group. `EXPAND` of a column is an error, as in DAX; other `EXPAND`s and `EXPANDALL` are
    do not work yet.
- **Tables:**
  - building and shaping: `FILTER`, `VALUES`, `DISTINCT`, `ALL…`, `SUMMARIZE`,
    `SUMMARIZECOLUMNS`, `ADDCOLUMNS`, `SELECTCOLUMNS`, `GROUPBY`/`CURRENTGROUP` (the table of
    `SUMX`, `AVERAGEX`, `MINX`, `MAXX`, `COUNTX`, `COUNTAX`, `PRODUCTX`, `STDEVX` and `VARX`
    only: not `CONCATENATEX`, say), `TOPN`,
    `TOPNSKIP`, `ADDMISSINGITEMS`; `ROLLUP`/`ROLLUPGROUP` and `ISSUBTOTAL` in `SUMMARIZE`;
  - combining: `CROSSJOIN`, `UNION`, `INTERSECT`, `EXCEPT`, `GENERATE(ALL)`, `TREATAS`,
    `NATURALINNERJOIN`, `NATURALLEFTOUTERJOIN` (on the columns of the same lineage, or of the
    same name for columns without one, a blank matching a blank; columns of the same name with
    different data types are an error; `MINX` and `MAXX` of text are text, but a measure of
    them, alone or in an `IF`, is a variant, as DAX declares it),
    `SUBSTITUTEWITHINDEX`;
  - constructing: `ROW`, `DATATABLE` (each value of its column's declared type), `{ }`,
    `GENERATESERIES`, `CALENDAR`, `CALENDARAUTO`;
  - `FIRSTNONBLANK`, `LASTNONBLANK`, over a column or a table of one column; no row when
    every value's expression is blank.
- **Time intelligence:**
  - `DATESYTD/QTD/MTD`, `TOTALYTD/QTD/MTD`, `DATESBETWEEN`, `DATESINPERIOD`;
  - `DATEADD` and `DATESINPERIOD` (from the last day of a month to the end of the moved
    month; for `DATEADD` and `SAMEPERIODLASTYEAR`, only a month end whose day before is in
    the dates too: February 28 alone moves to February 28), `SAMEPERIODLASTYEAR`,
    `PARALLELPERIOD`, `PREVIOUS/NEXT DAY/MONTH/QUARTER/YEAR`;
  - `STARTOF…`, `ENDOF…`, `FIRSTDATE`, `LASTDATE`, `OPENING/CLOSINGBALANCE…` (as `CALCULATE`
    of the period's date and the filter argument: a filter on the date table is kept);
  - a year end (`"6/30"`) on the functions of a year that take one.
- **INFO functions** (`functions/info.js`): every `INFO.*` on Microsoft's list but `CSDLMETADATA`, as
  Power BI names and orders their columns and codes their values (data types 2 text, 6 whole
  number, 8 number, 9 date, 10 decimal, 11 true/false; column types 1 data, 2 calculated, 3 row
  number, 4 calculated table column; cardinalities 1 one, 2 many, …). The compiler knows the model,
  so each is a constant table, written at compile time: it works wherever a table does (a `VAR`,
  `FILTER`, a join, a measure) and no filter context changes it.
  - IDs number the objects in the model's order: a table, its RowNumber column (each table has
    one, a key when it has no other), its columns, its partition, measures and calculation group.
  - Restrictions are pairs of a column's name and a value (`INFO.TABLES("Name", "Sales")`); an
    odd count or an unknown name is Power BI's error. `INFO.VIEW.*` take none and list names for
    IDs (a one-to-one relationship both ways round); they are the only ones a role may call, and
    object-level security hides from them what it hides.
  - `INFO.DEPENDENCIES` and `INFO.CALCDEPENDENCY`: what each measure, calculated column,
    calculated table and calculation item references (a column, and its table where it is a
    table's filter; a measure; a table; the active relationships `RELATED` follows). With
    `"QUERY", "<query>"`, what a query needs: the measures it names and, through them, the
    columns, the tables they scan (with their RowNumber column) and the active relationships from
    those to the columns read.
  - Perspectives, hierarchies and cultures (`INFO.CULTURES`, `INFO.OBJECTTRANSLATIONS`: each
    translated caption, description and display folder) are the model's, as its TMSL has them.
  - What the model object does not hold (storage, data sources, the deployed catalog) is a
    table of no rows, or of what the model says (the
    catalog's name and compatibility level); calendars and user-defined functions are Power BI's
    error below the compatibility level that has them.
- **Values:** logic (`IF`, `SWITCH`, `COALESCE`, `DIVIDE`, …), math, text, dates, `CONVERT`,
  `NAMEOF`.
- **Parent-child hierarchies:** `PATHLENGTH`, `PATHITEM`, `PATHITEMREVERSE` (`TEXT` or
  `INTEGER`) and `PATHCONTAINS`, over `PATH` (64 levels at most) or a path column of the source.
- **FORMAT** writes numbers and dates as DAX does in en-US:
  - the named formats: `General Number`, `Currency`, `Fixed`, `Standard`, `Percent`,
    `Scientific`, `Yes/No`, `True/False`, `On/Off`, `General Date`, `Long Date`, `Medium
    Date`, `Short Date`, `Long Time`, `Medium Time`, `Short Time`;
  - custom number patterns: `0` and `#`, the point, thousands separators, a comma before the
    point or at the end of the integer digits dividing by 1000 (after the fraction's digits it
    is nothing), `%`, `E+ E- e+ e-`, literals (`"text"`, `\c`, also between the digits as in
    `(###) ###-####`), and up to three sections (positive; negative; zero), a negative value
    that rounds to zero showing the zero section;
  - rounding at 15 significant digits, then half away from zero (`FORMAT(1.005, "0.00")` is
    `1.01`);
  - custom date patterns: `d` to `dddddd`, `w`, `ww`, `m` to `mmmm`, `q`, `y`, `yy`, `yyyy`,
    `h`, `hh`, `n`, `nn`, `s`, `ss`, `ttttt`, `c`, `AM/PM`, `am/pm`, `A/P`, `a/p`, `AMPM`; `m`
    right after an hour is minutes;
  - a blank is `""` (so a measure that is FORMAT is never blank, and SUMMARIZECOLUMNS keeps
    every group, as in DAX); a date with a number pattern is its serial number.
  - `Percent` is `0.00%`, without thousands separators.
- **FIXED** is FORMAT with `#,##0.00` (or `0.00` with no_commas, and the given decimals, which
  are constants); a blank is 0.
- **Values as text** (`&`, `COMBINEVALUES`, the text functions) follow DAX too: `0.1 + 0.2` is
  `0.3` (15 digits), `1E+20`, `TRUE` is `TRUE`, and a date is `1/5/2024`, with its time when it
  has one.
- **Text functions and blanks:** `LEN`, `TRIM` and `PATHLENGTH` of a blank are blank (of `""`,
  0, `""` and 0). `FIND` and `SEARCH` read a blank as `""`: nothing is found in it, so they
  return the NotFoundValue.
- **Trailing spaces are kept**, as Direct Lake keeps them (`"a "` is not `"a"`; an Import load
  trims them). **A long text is cut** at 32,764 characters, as Direct Lake reads it: a column the
  `trailingSpaces` option names (one holding a longer value) is read so (`passes/trim.js`: each
  scan of its table a projection of it with `left`, after the passes, so the plan reaches
  Substrait and every dialect with it); any other is read as the data has it.
  `trailingSpacesCheck()` is the statement that finds them.
  [Direct Lake probe](https://github.com/djouallah/dax-sql/actions/runs/51349190875):
  sorting the cut column, `LEFT(column, 32764)` or `column & ""` raises the page-size
  error. Sorting `LEFT(column, 32763)` succeeds.

### SQL

A `SELECT` over the model is a DAX query (`sql.js`). The translator builds the query's syntax
tree, the one `parser.js` builds for DAX, and the compiler takes it as it takes a parsed
DAX query: one plan, two languages, as Spark's SQL and DataFrames build the same logical plan.
No DAX text is written on the way; `sqlToDax` prints the tree as DAX for a log to show, and
parsing that text gives the same tree (a test holds it).

```sql
SELECT Product.Color, AGG(Orders) AS orders
FROM model
WHERE Customer.City IN ('Paris', 'Lyon')
GROUP BY ALL
HAVING orders > 2
ORDER BY orders DESC
LIMIT 10
```

- **SELECT:** columns to group by, and expressions of aggregates: `AGG(m)` or `MEASURE(m)` is
  measure `m`; `SUM`, `AVG`, `MIN`, `MAX`, `COUNT` and `COUNT(DISTINCT …)` aggregate a column.
  An aggregate's column is named by its alias, else by its measure, else by its text. A
  constant (`'orders' AS what`, an expression of literals) is a column of every row, added to
  the result (`SELECTCOLUMNS`): it keeps no group the aggregates leave out.
- **Names:** `table.column`, a measure as `AGG(Orders)` or
  `AGG(Sales.Orders)`, a column's name alone when one table has it. A name with spaces is
  quoted with double quotes (`AGG("Sales Amount")`), or `[brackets]`; single quotes are text, so
  `AGG('Sales Amount')` is an error. DAX's `'Table'[Column]` works too. `FROM` names the model.
- **WHERE** is `CALCULATETABLE`'s filters, one per condition joined by `AND`: a True/False
  filter on one table's columns, or `FILTER` of the columns it names. It has no aggregate.
- **GROUP BY ALL** groups by the SELECT's columns; `GROUP BY` can list them (names, positions,
  or other columns). The groups are `SUMMARIZECOLUMNS`', so a group whose aggregates are all
  blank is left out. Without `GROUP BY` the result is one row (`ROW`).
- **ROLLUP:** `GROUP BY a, ROLLUP(b)` adds the subtotal rows over `b`
  (`ROLLUPADDISSUBTOTAL(b, "name")`); a level in parentheses rolls its columns up together
  (`ROLLUP((b, c))`, `ROLLUPGROUP`), and several levels are DAX's hierarchy of them. Each level
  is named by a `GROUPING(col) AS name` of the SELECT, `col` one of its columns: the subtotal
  flag is Boolean for standalone model queries (`compile`, like DAX). In surrounding SQL
  (`compileStatement` and semantic views), `GROUPING` returns integer 1/0. A level the SELECT has no `GROUPING`
  of has a flag of its own, left out of the result.
- **HAVING** is a `FILTER` of the groups. It reads the SELECT's names and aggregates, the
  groups' columns, and measures the SELECT leaves out, on each group (context transition).
- **ORDER BY** is DAX's, by the result's columns (names, positions) or aggregates, blanks first
  ascending. **`ORDER BY ALL [ASC|DESC]`** is by every column, left to right. **LIMIT** and **OFFSET** are the SQL's, and `FETCH FIRST n ROWS ONLY` is
  `LIMIT n`. **`FETCH FIRST n ROWS WITH TIES`** is `TOPN(n, …)` on the ORDER BY's keys, which
  keeps the rows tied with the n-th.
- Conditions: comparisons, `AND`, `OR`, `NOT`, `IN`, `BETWEEN`, `IS NULL` (`ISBLANK`), `LIKE`
  (`'x'`, `'x%'`, `'%x'`, `'%x%'`), `CASE`, `CAST` (`AS DATE` drops the time),
  `TRY_CAST` (a failed conversion returns NULL without dropping the row), `DATE '…'`,
  `TIMESTAMP '…'`, `||` (below `+` and `-`, as in DuckDB), `%` (SQL's remainder, the sign of
  the dividend), `LOG(base, x)`, `TRIM`, `LTRIM`, `RTRIM` (the ends only); other functions are DAX's of
  the same name. Values compare as in DAX: text by case (as the engine compares it), a blank
  equal to 0 or `""`.
- A measure keeps its definition: nothing changes the filter context but `WHERE`. Over the
  model (`FROM model`), `SELECT *`, `DISTINCT`, joins, subqueries, `UNION`, window functions
  and `COUNT(*)` do not work; over its datasets, joins and subqueries are (below).

**Over the model's datasets.** A `FROM` that names the model's tables (`emp`, or
`scott_model.emp`, each with an optional alias) instead of the model reads them as the
relations of Apache Ossie's
[Relational Query Interface](https://github.com/apache/ossie/blob/main/core-spec/relational_semantics.md):
each table's measures are columns of it, evaluated by `AGG(e.m)`. The rules are SQL's, where
they differ from a DAX query's:

- Over one dataset, a `SELECT` without grouping or aggregates projects each matching row,
  including duplicates. `IS [NOT] DISTINCT FROM` treats NULL as a value, and `STARTSWITH`
  and `ENDSWITH` compare literal text, not `LIKE` patterns.
- The groups are those of the rows: a group whose measures are all blank is kept. A measure
  that counts (`COUNTROWS`, `COUNT`, `DISTINCTCOUNT`, ...; an Ossie metric whose SQL is a
  `COUNT`) is 0 over no rows, not blank, in the result and inside an expression or `HAVING`
  alike; an expression of aggregates makes no group of its own.
- A comparison (`=`, `<`, `IN`, `BETWEEN`, ...) with a NULL is not true, in `WHERE`, `ON` and
  `HAVING`: DAX's blank equals blank, 0 and `""`, so a manager-less employee would join a pet
  with no owner. `NOT` of one is not true either (three-valued logic), nor is `x = NULL`,
  `x NOT IN (1, NULL)`, `x NOT LIKE 'a%'` of a NULL `x`, or `x NOT IN (SELECT …)` when the
  subquery has a NULL; `NULL + 1`, `NULL - 1`, `1 / NULL`, `NULL % 2` and `NULL || 'a'` are
  NULL; `NULLIF` and `WHERE FALSE` work as SQL's.
- Joins (`JOIN`, `LEFT`, `RIGHT`, `FULL`, `CROSS`, on any condition, a table joined to itself)
  never repeat a row of a measure: `AGG(e.m)` is `m` over the rows of `e`'s table that the
  group's joined rows come from, each once, and none for the rows an outer join pads.
- `WITH`'s queries, and subqueries in `FROM` that only pass rows through, are put in place:
  their relations join the query's, their `WHERE` is its (it does not work when a later `RIGHT`
  or `FULL` join pads the subquery's rows), and a measure keeps its identity when renamed. A join to a subquery whose columns only its `ON` reads is a filter of the
  other side (a top N, a list of keys). A scalar subquery is computed once, outside the query's
  filters; `IN (SELECT ...)` too.
- `NULLS FIRST` and `NULLS LAST` sort either way;
  `GROUP BY` takes expressions (`EXTRACT(YEAR FROM hiredate)`).

One table grouped by its columns is the `SUMMARIZECOLUMNS` above, with the table's rows
counted beside the measures so that the groups are its rows'. So is a star: joins along the
model's relationships from one root to their one sides (`emp JOIN dept ON e.deptno =
d.deptno`), by `INNER JOIN` or a `LEFT JOIN` that adds a one side, which repeat no row of the
root. The root's rows are the groups'; another table's measure is `CALCULATE(m, root)`, its
rows those the root's reach; an `INNER JOIN` keeps the root's rows whose key the one side
has. `one LEFT JOIN many` is one too, grouped by the one side's columns, the many side's
measures over its rows that match one (the one side's key not blank) and that the `ON`'s
other conditions keep. Anything else follows the
spec's reference strategy (Section 9), in DAX: the joined rows are a variable of the query
(`GENERATE`, `GENERATEALL` of `FILTER`s on each `ON`, each relation's columns named
`alias.column`), the groups their distinct values, and each measure a `CALCULATE` of it under
`TREATAS` of its table's primary key, as the group's rows hold it. A table in a join needs a
key: its dataset's `primary_key`. Apache Ossie's query compliance cases (`compliance/query`)
are queries of the suite in this DAX (`queries/scott/ossie`), answered by Power BI.

**Parameter markers** (`?`, `$1`, `$name`) stand where a value can be: the engine binds them when
it runs the SQL, and dax-sql reads no value. Each is written back in the compiled SQL in the
value's place, cast to its type: the type of what it is compared with (`x = ?`, `x IN (?, ?)`,
`x BETWEEN ? AND ?`, `HAVING s > ?`), or `CAST(? AS type)`'s; anywhere else it is a `SEMANTIC`
error asking for that CAST. A `?` is written `$n`, the n-th of the whole statement (the model's
queries and the SQL around them), since a model's SQL may write a value twice; `?` and `$` in one
statement are a `SYNTAX` error, as DuckDB has it. A value bound is compared as DAX compares (a
NULL is a blank: `= ?` bound to NULL keeps the blank and empty values). In the plan a marker is a
value of its own (`param`), in Substrait a `DynamicParameter` (in a lambda `param:<marker>/0:<type>`,
which names it). DuckDB writes them; another dialect gives an `ERROR` for one until its
binding is written.

**In a statement of the engine's SQL** (`compileStatement`), a `SELECT` over the model is a
relation: in parentheses, wherever the engine takes a subquery (a `WITH`'s query, `FROM`, an
arm of a `UNION`, `IN`), or an arm of a `UNION` without them (up to the `ORDER BY` of the
whole, after the last arm). Each one is compiled as above and its SQL put in its place; the
rest is the engine's SQL, passed through as written, so it can join, union, window or filter
what the model answers with its own tables. The model is not a table: a measure has no value
until the groups are chosen, so there is no view of it, and it is named only as the `FROM` of
such a `SELECT` (`JOIN model` is an error); `model.dataset` names the model too. The scanner
reads only what nesting depends on (strings, quoted names, `$$` strings, comments,
parentheses), so `FROM model` in a string or a comment is text. A `SELECT` over the model
reads no column of the statement around it. On T-SQL, which nests no `WITH`, the model
queries' CTEs are one `WITH` at the top of the statement, an ordered one takes `OFFSET 0 ROWS`,
and an arm of a `UNION` is a named subquery.

```sql
WITH m AS (SELECT Product.Color, AGG(Orders) AS orders FROM model GROUP BY ALL)
SELECT m.*, p.n FROM m JOIN (SELECT "Color", COUNT(*) AS n FROM "Product" GROUP BY ALL) p USING ("Color")
```

### How it works

`src/`, in the order a query goes through it:

| File | |
|---|---|
| `index.js` | the API: `createCompiler`, `createViews` |
| `lexer.js`, `parser.js` | DAX text into a syntax tree |
| `sql.js` | a SQL `SELECT` over the model into a DAX query; a statement's model queries |
| `views.js` | semantic views: their statements, and the models named in SQL |
| `model.js` | the model object read: tables, columns, measures, relationships; expanded tables and filter propagation |
| `compiler.js` | the tree into an intermediate form, with the filter context as a value |
| `context.js` | the filter context: its filters, and what removing columns leaves of them |
| `functions/` | the function library, by kind |
| `ir.js` | the intermediate form: scalars, tables, rows, aggregates over scans |
| `lower.js`, `plan.js` | the intermediate form into the query plan, the compiler's fusion built in (DuckDB's SQL), and the plan's nodes |
| `passes/` | the optimizer: passes over the query plan (`decorrelate.js`, `fuse.js`, `fuse-applies.js`, `joins.js`, `outer.js`, `standard.js`, `exact.js`, `share.js`, `inline.js`, `renames.js`, `prune.js`) |
| `plan-sql.js`, `explain.js` | the query plan as SQL; drawn as a tree |
| `format.js` | FORMAT's patterns, read into what a dialect writes |
| `dialects/` | what differs between SQL engines: `base.js` (the interface), `duckdb.js`, `duckdb-format.js`, `tsql.js`, `tsql-format.js`, `arrow.js` and `arrow-format.js` (what `polars.js` is written on), `polars.js`, `sparksql.js`, `sparksql-format.js` |
| `errors.js` | `DaxError` and its codes |

The SQL it writes:

- An aggregate is a grouping of its table's rows under its filters, by the columns it is
  read at, joined to the rows that read it.
- The aggregates of SUMMARIZECOLUMNS and ROW are fused where they can be. Those over the same
  table under the same filters become one `GROUP BY` in a CTE, joined to the groups.
- `VALUES` of a column the context binds to one value is that value, not a scan. That turns
  per-group subqueries like the aac model's "days the daily table lacks" into fused groups.
- A filter of a column's values with conditions on that column alone, like
  `FILTER(ALL('Date'[Date]), 'Date'[Date] >= x)`, is a condition on the scan's own row when
  every row has a value of that column: the scan's own column, or one reached over
  relationships under `assumeIntegrity`. There is no subquery, so the engine can
  skip the rows the condition rules out.
- A total over the rows of a fused group, like `CALCULATE(x, ALLSELECTED(…))` next to `x` by
  group, is the group's values added up, not a second scan: by none of its keys or by some
  (a share within a date and time), from a level before (a subtotal), and with filters of its
  own on the joined tables. This holds for sums, counts, minima, maxima and averages.
- Aggregates by the same keys whose filters differ on the joined tables share one scan, each
  with its `FILTER`.

To add an engine, extend `Dialect` in `src/dialects/base.js` (it lists the functions and
aggregates to write, and the hooks a dialect may have) and pass an instance as `dialect`.

### T-SQL

`dialect: 'tsql'` writes T-SQL for Microsoft Fabric's SQL analytics endpoint and Warehouse,
tested on a lakehouse's SQL analytics endpoint. It is written from the same plan as every other
dialect's (unnested): the dialect says how to write what differs (conditions and boolean values,
`NULLS FIRST/LAST`, `LATERAL`, `||`, a window's `ORDER BY`).

**What it writes differently**

- **No boolean type:** a boolean value is a `BIT`, a condition is `(x = 1)`, and FALSE where
  unknown is `(CASE WHEN c THEN 1 ELSE 0 END = 1)`.
- **Text:** compared as the database's collation compares it (a lakehouse's text is binary
  UTF-8, so by case there), and exactly whatever the collation (FIND, SUBSTITUTE, EXACT) with
  `Latin1_General_100_BIN2_UTF8`. A literal with trailing spaces is cast: Fabric drops them
  otherwise, in a query over a table. For `<`, `<=`, `>` and `>=`, ties under the text sort
  collation are broken by the number of trailing spaces, which T-SQL's comparison pads away.
- **The rest:** `OUTER`/`CROSS APPLY` for `LATERAL`; a CASE inside an aggregate for `FILTER`;
  `OFFSET … FETCH` for `LIMIT`; typed blanks (`IN` over an untyped NULL keeps nothing on Fabric).

**Fabric runs some correlated subqueries as loops**, where DuckDB decorrelates them all (a RANKX
of 121 rows took over 300 s, and under 1 s so). T-SQL is given the plan unnested
(`passes/unnest.js`: no apply, no correlated EXISTS); `COALESCE((SELECT …), <a blank>)` is
`ISNULL`, which Fabric decorrelates; and a subquery in a CASE's branch is a row the CASE reads.

**Fabric computes again what the SQL writes again**: a CTE at each name, a subquery at each
copy. A relation the plan reads twice is one definition (`passes/share.js`), and a value a
function names more than once (a fixed decimal's rounding, a date as text) is written once, in a
row the function reads (the dialect's `bind`).

A table filter of a table's own rows is their conditions on DuckDB too: as a semi-join it
joined the table to itself on every column (a SUMMARIZE with a measure by year and category
took 40 s over a million rows, 1 s so).

The last two are DuckDB's too (a `LATERAL` join): it plans a subquery at each copy, and a
calculation group's items, each a `CASE` over the same measures, were 344 scans of one table
(43 s on the test data, 5 s so). Values of more than 2 MB are left as written.

In both dialects, a filter table that is a VAR (as Power BI names each filter of a visual) is
read as the same table written in place: `FILTER(KEEPFILTERS(VALUES(T[c])), …)` is its
conditions on the scan, and `TREATAS({"AR", "CA"}, T[c])` is `c IN ('AR', 'CA')`, which the
engine can apply as it scans.

Where T-SQL can't do what DAX does (each a mismatch, a bug):

- T-SQL FLOAT cannot return infinity or NaN. Direct results still come back blank.
  Where a comparison or a cap consumes the quotient, the dialect can decide the
  zero-denominator case before division, retaining a finite result and its row.
- A sum (and an average) of floating-point values is an exact decimal sum, the same in any
  order: Fabric adds FLOATs in an order of its own each time, so one measure written twice (a
  RANKX's row and the rows it ranks) could differ in its last digit. 0.1 + 0.2 is 0.3 here.

What T-SQL has no function for is written with what it has:

- **FORMAT** with a pattern (`tsql-format.js`): the same rules as DuckDB's, the value rounded to
  15 significant digits and then at the pattern's places as a DECIMAL; the integer digits and a
  date's parts through Fabric's `FORMAT`, with DAX's tokens as .NET's.
- **SUBSTITUTE with an instance number**: that many `CHARINDEX`es, each from just past the one
  before, and a `STUFF`. The number is a constant (T-SQL splits no text on a text), up to 64.
- **PERCENTILE.EXC, PERCENTILEX and PERCENTILE.INC with a k that is not a constant**: the values
  as a JSON array (`STRING_AGG`), read back in order by a subquery (`OPENJSON`, numbered), and
  the two around the rank interpolated. Not an ordered aggregate: Fabric takes no two of them
  with different orders in one SELECT.

`conformance/engines/dax-sql-tsql` runs the suite on a Fabric lakehouse's SQL endpoint, over the suite's data as the
lakehouse's own Delta tables (`lakehouse.py` writes them with delta-rs, in schema `daxconf`):
the tables a model reads, run by Fabric's distributed engine. It has its own driver, so the
package depends on nothing new. `tsql.yml` runs it, by hand, signed in as the Oracle is (an OIDC federated login); a query has 30 s to answer.

### Arrow SQL

`dialects/arrow.js` writes the SQL the Polars dialect is built on; it is not a
dialect of its own. It has what DuckDB has but `QUALIFY` (a SELECT around the window) and lists;
each relation a SELECT reads is a CTE of its own (no `MATERIALIZED`), a value is written where it
is read, and a blank-safe key is `IS NOT DISTINCT FROM`. Where it differs from DuckDB's:

- A constant is computed when the query is planned, in a branch never taken too: `ERROR`'s
  failing cast reads its message under `random()`.
- `/` of two whole numbers is a whole number and a division by zero an error: both are written
  out (a double's division; infinity or NaN for zero, as on DuckDB).
- A NULL in a subquery's column is text, which no UNION arm of a number matches: a blank where a
  column is (a subtotal's key, a measure blank at a level) is cast to the column's type.
- An aggregate belongs to the query whose columns it reads, so one over a subquery that reads an
  outer row is over a SELECT of it.

### Polars

`dialect: 'polars'` writes `arrow.js`'s SQL as Polars' SQLContext reads it: Polars main's, at the
commit in `conformance/engines/dax-sql-polars/polars.ref`. A release is behind it: 2.2.0 has no
`ERROR`, `LAST_DAY`, `ASCII`, `LOG` of one argument, nor a number times an interval. Where it
differs from `arrow.js`'s:

- No `MATERIALIZED`. Each relation a SELECT reads is a CTE of its own (`flatSql`): Polars runs the
  suite 13% faster so than with relations nested.
- A number written as text is bound once, in a subquery's row; a short value is written where it is
  read. A financial function of many stages (bonds, `RATE`,
  `VDB`) is lifted instead: a CTE for each stage, over every row at once.
- A difference of dates in days is the days since 1970 (a date less a date is a
  duration).
- A constant number of days or months is `INTERVAL 'k months'`, any other `n * INTERVAL '1 month'`.
- A division's divisor is multiplied by a 1 that is a column's: over one value Polars multiplies by
  the reciprocal, whose last bit may be off.
- A blank-safe key is `IS NOT DISTINCT FROM` (no `ARRAY = ARRAY`, no `ROW()::record`).
- `ROUND`'s places are a constant. Whole numbers are 64 bits: Polars computes a `CASE`'s
  branches no row takes, and a failing cast there fails the query.

`conformance/engines/dax-sql-polars/adapter.mjs` runs the suite on Polars over the CSVs
(`worker.py`, one process for each model), each query matching Power BI or not. `polars.yml` runs
it, by hand, on that commit of Polars main, or on a release from PyPI (`version`).

### Spark SQL

`dialect: 'sparksql'` (`dialects/sparksql.js`) writes Spark SQL, tested on LakeSail Sail.
`conformance/engines/dax-sql-sparksql/adapter.mjs` runs the suite on it; `sparksql.yml` runs that,
by hand.

### Tests

```sh
npm install   # DuckDB for Node, for the tests only
npm test
```

`npm test` runs `test/*.test.js` and `formats/test/*.test.js`:

- `smoke.test.js`, on a small sales model (`test/fixtures/contoso.js`): representative queries
  compile and run on DuckDB, with and without roles; errors carry their codes; the SQL keeps
  its shape (a filter inline on the fact, a selected total read off the groups).
- `belowjoins.test.js`: a fact's sums and counts grouped by its keys before its joins answer
  as the joins do, and are not where that groups nothing; a one-row bound tested at the scan;
  text keys joined as stored where `mixedCase` is false; a text sorted by one key a text.
- `sql.test.js`: each SQL query answers what its DAX query answers; its errors carry their
  codes; `compileStatement`.
- `datasets.test.js`: SQL over the datasets answers what plain SQL over the same tables does
  (NULLs, joins, `IN` and `LIKE`, `CAST`, `%`, `WITH TIES`).
- `views.test.js`: semantic views' statements, run on DuckDB.
- `explain.test.js`: the query plan as drawn, and its SQL answering as the compiled SQL does.
- `dialects.test.js`: every conformance query is Polars and Spark SQL, or a
  `DaxError`; every plan draws (as lowered, unnested, optimized).
- `errors.test.js`: any text is SQL or a `DaxError`: every function and modifier with 0 to 4
  arguments of each kind on every dialect (too few is DAX's error, `minArgs` in
  `functions/index.js`), the suite's queries broken on purpose (`conformance/tools/mutate.mjs`),
  a query that is no text; what Substrait has compiles on every dialect.
- `plan.test.js`: every plan well formed (`src/check.js`) as lowered and after each pipeline,
  and the same after its Substrait round trip; the check finds a plan broken each way it looks.
- `tsql.test.js`: every conformance query is T-SQL with nothing Fabric lacks, or an `ERROR` by
  name; the shapes Fabric needs.
- `formats/test/formats.test.js`: TMSL to Ossie and back answers every measure as the TMSL
  does, on DuckDB, for contoso and aac (`conformance/models/aac`, whose `ossie.yaml` is its
  `model.bim` as Ossie); which measures are SQL and which DAX; what the extension may hold; a
  file of the earlier shape, and one of the spec before, reads as it did; an Ossie model in SQL
  reads as DAX, `AGG`, `source.column` and `ROUND` included.

In CI:

- `conformance.yml`: the suite against Power BI's goldens (`conformance/`). A release waits for
  it. Its `plan` job runs the suite through the plan the optimizer makes (`DAXSQL_PLAN=1`,
  decorrelated by a pass of its own: a second opinion on the one every engine is given), with
  `DAXSQL_CHECK` set: each pass's plan checked (`src/check.js`: its columns its operator's, every
  column read one its inputs have, no DAX operator left after `standard`); its `substrait` job
  parses every plan with Substrait main's protos, and reads each back and writes it again, the
  same plan (`conformance/tools/substrait-roundtrip.mjs`). Its `coverage` job and `test.yml`
  report what of `src/` the suite and the unit tests reach (c8). Its `agree` job
  (`conformance/tools/agree.mjs`, and `agree-daily.yml` with the date as its seed) holds
  dax-sql to itself with no Power BI: random queries (`fuzz-grammar.mjs`) over every model, each
  compiled and run three ways on DuckDB (the same rows or the same failure) and written for every
  dialect, and queries broken on purpose, SQL or a `DaxError` everywhere.
- `perf.yml` (`conformance/engines/dax-sql/bench.mjs`): every query timed by the commit and by
  the one before, on one runner, the fastest of three rounds each: more than 10% slower in all,
  or a query 1.5 times as slow and 50 ms more, fails.
- `ossie-query.yml` (Ossie's main): the wide table cases that raise an error, each one's Layer 3
  JSON through `formats/ossie-wide.js`, must raise its code (`formats/test/ossie-wide.mjs`). A
  release waits for it. Ossie's cases that answer rows, and the view expander's grid (totals,
  groups, `WHERE`, `HAVING`, `ROLLUP`, CTEs, scalar operators over `AGG`, stars, fan-outs, chasm
  traps, snowflakes over every model, values from the data with a fixed seed), are the suite's,
  answered by Power BI (`conformance/tools/ossie/`).
- `ossie.yml` (Ossie's main, every morning too): what `formats/ossie.js` writes for every model
  here passes Ossie's own validator (`validation/validate.py`), and Ossie's portability ladder
  (`compliance/portability`) comes back from dax-sql PORTABLE, every element, as its grader
  scores it. A release waits for it.
- `pages.yml`: the site (`docs/`, https://djouallah.github.io/dax-sql/), whose every example is
  compiled by the code on main before it is published.
- `tsql.yml` (a push that changes the compiler or the suite): the suite as T-SQL on the Fabric
  lakehouse's SQL endpoint, each query matching or not, with the slowest queries in its summary.
- `oracle.yml`, by hand: Power BI's answers for the suite's new or stale queries.
- [analytics-as-code](https://github.com/djouallah/analytics-as-code) runs its model's measures
  and its dashboard's queries through this package on every push, and compares them with its
  deployed Power BI model on request.
