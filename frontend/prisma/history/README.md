# Former migrations

These files were written while the container still started with `prisma db push`, so production never ran them. They do not start from an empty database either. `prisma/migrations/20261231200000_baseline` holds the whole schema instead, and `20261231210000_first_values` repeats their data steps for rows from before each change.

Not repeated: deleting newsletter sign-ups without a confirmation (`20261119190000`). The owner wanted it only after a lawyer has agreed. The SQL is in that folder and can be run by hand once that is settled.

New migrations go into `prisma/migrations`. Nothing is added here.
