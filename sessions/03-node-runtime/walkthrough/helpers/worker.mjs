// A pretend queue worker for code-along 4.
// It "processes a job" every 20 ms and prints `ready` once it has started.
// It is started by 04-signals-streams.ts — you don't run it directly.

// STEP 4.3 uses this flag. Uncomment it when you get there.
// let shuttingDown = false;
const jobs = setInterval(() => {}, 20);
console.log('worker: ready');

// Safety net: never outlive a demo. An unref'd timer doesn't keep the
// process alive, but it still fires while the interval above is running.
setTimeout(() => {
  console.log('worker: no signal after 10 s, exiting');
  process.exit(1);
}, 10_000).unref();

// STEP 4.3 — graceful shutdown: stop taking work, finish in-flight work, exit 0.
// TODO: function shutdown(signal) {
//         if shuttingDown is already true, return (a second Ctrl+C must not run it twice);
//         set shuttingDown = true;
//         console.log(`worker: got ${signal}, draining in-flight job`);
//         clearInterval(jobs);  — stop taking new work
//         after 100 ms (setTimeout): console.log('worker: drained, exiting 0'); process.exitCode = 0;
//       }
//       process.on('SIGTERM', shutdown);
//       process.on('SIGINT', shutdown);
// Before you add it, predict: what exit code and signal will step 4.4 print?

// Keeps lint quiet until you use these names. Delete this when you are done.
void jobs;
