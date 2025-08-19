
require('dotenv').config(); 
const axios = require('axios');
const LOG_SERVICE_URL = 'http://20.244.56.144/evaluation-service/logs';
const { AUTHORIZATION_TOKEN: LOG_AUTH_TOKEN } = process.env;
const ALLOWED_VALUES = {
    levels: new Set(["debug", "info", "warn", "error", "fatal"]),
    backendPackages: new Set(["cache", "controller", "cron_job", "db", "domain", "handler", "repository", "route", "service", "auth", "config", "middleware", "utils"]),
    frontendPackages: new Set(["api", "auth", "config", "middleware", "utils"]),
};
const Log = async (runtimeStack, severityLevel, packageName, messageText) => {
    if (!LOG_AUTH_TOKEN) {
        return console.error("FATAL: AUTHORIZATION_TOKEN is not defined in your .env file.");
    }
    if (runtimeStack !== 'backend' && runtimeStack !== 'frontend') {
        return console.error(`Validation Error: Invalid stack '${runtimeStack}'.`);
    }
    if (!ALLOWED_VALUES.levels.has(severityLevel)) {
        return console.error(`Validation Error: Invalid level '${severityLevel}'.`);
    }
    if (runtimeStack === 'backend' && !ALLOWED_VALUES.backendPackages.has(packageName)) {
        return console.error(`Validation Error: Package '${packageName}' is not valid for the backend.`);
    }
    if (runtimeStack === 'frontend' && !ALLOWED_VALUES.frontendPackages.has(packageName)) {
        return console.error(`Validation Error: Package '${packageName}' is not valid for the frontend.`);
    }
    try {
        const result = await axios.post(
            LOG_SERVICE_URL, 
            { stack: runtimeStack, level: severityLevel, package: packageName, message: messageText },
            {
                headers: {
                    'Authorization': `${LOG_AUTH_TOKEN}`,
                    'Content-Type': 'application/json',
                },
            }
        );
        console.log('✅ Log created successfully:', result.data);
    } catch (error) {
        const errorMessage = error.response?.data?.message || error.response?.data || error.message;
        console.error('❌ Failed to send log to server:', errorMessage);
    }
};
module.exports = { Log };