# Setup before training

Allow about 20 minutes, preferably the day before class. Use a computer where you can install tools and run local programs.

1. Install the **Node.js 24 LTS** line, which includes npm. If your organisation manages installers or npm registry access, use its approved method. Open a fresh terminal and confirm that `node --version` begins with `v24.` and that `npm --version` prints a version. [Node.js downloads](https://nodejs.org/en/download)
2. Install **Git** and **Visual Studio Code** (or another editor with TypeScript support). Check `git --version`. The VS Code ESLint extension is optional. [Git downloads](https://git-scm.com/downloads) · [VS Code downloads](https://code.visualstudio.com/download)
3. Clone the participant repo from the link your trainer sent. In a terminal, go into the folder that contains `package.json` and run:

   ```sh
   npm ci
   npm exec tsc -- --version
   npm run typecheck
   npm run lab -- 01 walk
   npm run lab -- 01 test
   ```

   - `tsc` prints a version number.
   - The typecheck prints nothing, which means it passed.
   - `walk` lists the Module 01 code-along steps.
   - The Module 01 test runs and **fails**. That's expected: the lab starts unfinished and turns green when you complete it in class.

4. If your machine allows local network servers, run `npm run mock`. Open `http://127.0.0.1:4020/services` in a browser and check that you see JSON listing the three services. Then press Ctrl+C in the terminal to stop the server. If you can't bind a local port, tell your trainer; every lab also works without the server.

If something fails, send your trainer your operating system, the output of `node --version` and `npm --version`, and the first error message. On a managed network, check registry access with your IT contact. If PowerShell blocks `npm`, use Command Prompt or run `npm.cmd` instead.
