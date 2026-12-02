import Lake
open Lake DSL

package formal

@[default_target]
lean_lib Formal

@[default_target]
lean_exe planeval where
  root := `Main
