// PM2 ecosystem configuration (CommonJS because package.json has "type": "module")
// Uses PM2's built-in cluster mode directly on src/server.js so workers are not double-clustered.
const pm2Instances = process.env.PM2_INSTANCES;

module.exports = {
  apps: [
    {
      name: "action-coach-api",
      script: "./src/server.js",
      exec_mode: "cluster",
      instances: pm2Instances ? Number(pm2Instances) || pm2Instances : "max",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      min_uptime: "10s",
      max_restarts: 10,
      kill_timeout: 5000,
      listen_timeout: 8000,
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss.SSS Z",
      out_file: "./logs/pm2-out.log",
      error_file: "./logs/pm2-error.log",
      env: {
        NODE_ENV: "development",
        PORT: 4000,
        LOG_LEVEL: "info",
        LOG_FORMAT: "pretty",
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 4000,
        LOG_LEVEL: "info",
        LOG_FORMAT: "json",
      },
    },
  ],
};
