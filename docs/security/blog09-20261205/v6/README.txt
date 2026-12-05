WORLDIFACT / Blog 9 — V6 Privacy Web Filtering task router
Verified upstream commit bd87416d9fec1bf24bce6e794c879d6174d614f8
Upstream source (not bundled):
https://huggingface.co/datasets/8Planetterraforming/Parameter-Golf-V6-Privacy-Web-Filtering/resolve/bd87416d9fec1bf24bce6e794c879d6174d614f8/build_v6_dataset.py
For reproduction, save the source at upstream-v6.py; verify SHA-256
c5441240a041880b62534dce162f0903d45ae692c0851425ef643bf9c3c1022d.
Do not execute that source directly. The experiment parses its AST and
runs only 14 explicit synthetic privacy functions, no top-level code.
Then run Python 3.12.16: PYTHONHASHSEED=0 python3 experiment.py replay.json
Compare output and result.json against the bundled run. Two independent
process runs gave identical output, results and empty stderr.

V6 training: 800 records generated in memory from eight privacy-task templates.
Only their task goals and section header labels entered training; only 27
different unordered layouts exist, so the 800 records are not 800 independent
examples. Identity functions were replaced with literal placeholders, and
all block bodies and generated targets were discarded. No generated raw
rows are bundled or written. No credential, actual user data, web access,
unauthorized-access generator, real operation, or GPU was used.

Evaluation: 24 manually written new goals across eight classes. Two views
share the same 24 test cases: familiar section header names versus a layout
shift that renames the headers. Goal-only: 12/24 in either view. With section
headers: 23/24 with familiar labels, but 11/24 after renaming, including
eight high-margin wrong predictions (margin >= ln(3)).
The classifier overfit familiar headers and must not drive disclosure,
privileged actions, authorization, or unattended privacy processing.
Its task routing result cannot be compared directly to PII recognition
or the separate simulation of a deterministic access gate.
