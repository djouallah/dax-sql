/-
planeval: the plan's semantics as a process. One JSON object a line on stdin, one answer a line on
stdout:
  {"data": "<id>", "tables": {...}}                        -> {"ok": true}   (an instance, kept)
  {"job": 1, "data": "<id>", "seed": "...", "plan": {...}} -> {"ok": {rows, keys, ordered}}
                                                              or {"error": "..."}
-/
import Formal

open Lean Formal

partial def loop (stdin stdout : IO.FS.Stream) (store : IO.Ref (List (String × Json))) : IO Unit := do
  let line ← stdin.getLine
  if line.isEmpty then return
  let text := line.trimRight
  if !text.isEmpty then
    let answer : Json ← match Json.parse text with
      | .error e => pure (Json.mkObj [("error", Json.str s!"UNSUPPORTED: not JSON: {e}")])
      | .ok j =>
        if jnull (jget j "job") then do
          store.modify (fun s => (jstr j "data", jget j "tables") :: s.filter (fun p => p.1 != jstr j "data"))
          pure (Json.mkObj [("ok", Json.bool true)])
        else do
          let tables := ((← store.get).find? (fun p => p.1 == jstr j "data")).map (·.2) |>.getD Json.null
          match runPlan tables (jstr j "seed") (jget j "plan") with
          | .ok r => pure (Json.mkObj [("ok", r)])
          | .error e => pure (Json.mkObj [("error", Json.str e)])
    stdout.putStrLn answer.compress
    stdout.flush
  loop stdin stdout store

def main : IO Unit := do
  let store ← IO.mkRef ([] : List (String × Json))
  loop (← IO.getStdin) (← IO.getStdout) store
