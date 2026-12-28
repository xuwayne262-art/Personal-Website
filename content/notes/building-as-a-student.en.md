---
title: Building a product as a college student
folder: ucsdplans
date: 2026-12-27
---

A working list, taken from how UCSDPlans is put together.

- **Use what is already public.** Grades, classes and seats come from what UC San Diego itself publishes, and none of it needs a key. Two things come from a community project, the GE lists and professor ratings, and the site says so.
- **Keep it cheap to run.** Course data is static JSON. A half-hourly check costs about a minute of GitHub Actions, which fits a free plan.
- **Let failure be boring.** If an update fails a check, nothing is published and the site keeps yesterday’s data.
- **Say what you do not know.** Seat counts show their date. Estimates are labeled as estimates.
- **Write the reason down.** The README explains why each rule exists, so a fix is not undone a month later.
