const app = require("./app");
const env = require("./config/env");

app.listen(env.port, () => {
  console.log(`Rafeeq API is running on port ${env.port}`);
  console.log(`Environment: ${env.nodeEnv}`);
  console.log(`Health check: http://localhost:${env.port}/api/health`);
});
