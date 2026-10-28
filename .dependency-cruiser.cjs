/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-is-pure',
      comment: 'domain/ must not depend on components, store, services or app',
      severity: 'error',
      from: { path: '^src/domain' },
      to: { path: '^src/(components|store|services|app)' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: false,
    includeOnly: '^src',
    reporterOptions: {
      archi: {
        collapsePattern: '^src/[^/]+/[^/]+',
      },
      mermaid: {},
    },
  },
};
