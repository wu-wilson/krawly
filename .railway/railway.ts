import { defineRailway, github, project, service } from "railway/iac";

const repo = "wu-wilson/krawly";

export default defineRailway(() => {
  const web = (name: string, domain: string) =>
    service(name, {
      source: github(repo, { branch: "master", checkSuites: false, rootDirectory: `/${name}` }),
      build: {
        builder: "RAILPACK",
        buildEnvironment: "V3",
        buildCommand: "npm run build",
        watchPatterns: [`${name}/**`],
      },
      deploy: {
        startCommand: "npm start",
        healthcheckPath: "/",
        healthcheckTimeout: 100,
        restartPolicyType: "ON_FAILURE",
        restartPolicyMaxRetries: 10,
        // Time for open requests to finish on SIGTERM; one can take the proxy 10 seconds.
        drainingSeconds: 15,
      },
      replicas: { sfo: 1 },
      domains: [domain],
    });

  return project("krawly", {
    resources: [web("server", "api.krawly.dev"), web("client", "krawly.dev")],
    variables: { managed: false },
  });
});
