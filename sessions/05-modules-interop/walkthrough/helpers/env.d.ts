// Adds the environment variables our tools read to Node's type for process.env.
// `declare global` reaches out of this module and changes a global type, for every file in the project.

// STEP 3.4 — merge one more property into NodeJS.ProcessEnv (the interface @types/node declares).
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      /** Where a deploy goes. Unset means staging. */
      DEPLOY_ENV?: 'production' | 'staging';
    }
  }
}

// `declare global` is only allowed in a module, so this file needs an export.
export {};
