# Contributing

Open a pull request. The checks run by themselves, and one of them decides: **PR verdict**. Green means it
is safe to merge. Red or yellow comes with a comment that says why.

## Changing an answer? Bring a query

Power BI decides what is right, not a unit test. If your change makes dax-sql answer something
differently, add a query that main gets wrong today:

`conformance/queries/<model>/<family>/<id>.dax`

```dax
// note: half of a fixed decimal past 2^53 ten-thousandths
EVALUATE ROW("x", ...)
```

- Do not write the expected answer. Power BI is asked, by itself, on a Direct Lake and an Import model.
- If Power BI rejects the query on purpose, say so: `// expect: error`.
- Use one of the [models](conformance/models) there are. If none can show your case, say so in the pull
  request: a model is added by the owner.
- `INFO` functions and the ones that name the user are not asked for a pull request.

More on writing queries: [CONTRACT.md](conformance/CONTRACT.md#writing-queries).

## What the verdict says

| It says | It means | What to do |
|---|---|---|
| **Broken** | A known answer changed, a plan is invalid, something is slower, or part of the public API is gone | Fix it. Nobody can wave this through |
| **Not proven** | The answer changed and Power BI has not confirmed it, or no query runs your new lines | Add a query that does |
| **For the owner to decide** | You touched something the checks rest on (workflows, goldens, the runner, models, dependencies), added to the API, or changed something an existing test promised | Say why in the pull request |
| **Waiting** | A check or Power BI has not answered yet, or main moved | Wait, or press **Update branch** |

The checks use main's tests, queries and goldens, not your copy of them. Do not edit an existing query or
a golden to make something pass.

## For the owner

- Green: merge it.
- The label `accepted` lets **Not proven** and **For the owner to decide** through. A new push removes it.
- Your own change: `gh pr create --fill`, then `gh pr merge --auto --merge`. It merges itself when green.
- After changing the checks themselves, run [PR gate self-test](.github/workflows/pr-selftest.yml): it puts
  bad changes through them and fails if one comes out green.

Green does not cover the answers of Polars, Spark SQL and T-SQL (their suites are run by hand), and it
cannot tell a bad intention from a good one.
