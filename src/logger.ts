import winston, { format } from "winston";
import DiscordHook from "./utils/LoggerDiscordWebhook.js";
const { combine, label, printf, timestamp } = format

const customFormat = printf(({ level, message, label, timestamp }) => {
    return `${timestamp} [${label}] ${level}: ${message}`;
});

const timezone = () => {
    return new Date().toLocaleString("BR", { timeZone:  "America/Sao_Paulo" })
}

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL ?? "info",
    format: combine(label({ label: '🚨' }), timestamp({ format:timezone }), customFormat),

    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'error.log', level: 'error' }),
        new winston.transports.File({ filename: 'info.log', level: 'info' }),
        new DiscordHook({url: process.env.DISCORD_LOG_WEBHOOK, level: 'info'})
    ]
});

export default logger
