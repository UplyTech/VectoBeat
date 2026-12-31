# Former migrations

These files were written while the container still started with `prisma db push`, so production never ran them. They do not start from an empty database either. `prisma/migrations/20261231200000_baseline` holds the whole schema instead, and `20261231210000_first_values` repeats their data steps for rows from before each change.

New migrations go into `prisma/migrations`. Nothing is added here.
