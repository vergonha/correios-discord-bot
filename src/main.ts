import "reflect-metadata"

import { Events, IntentsBitField } from "discord.js";
import { Client, DIService, tsyringeDependencyRegistryEngine } from "discordx";
import connection from "./database/connection";
import logger from "./logger";
import updates from "./routine/sendUpdates";
import { importx } from "@discordx/importer";
import { dirname } from "path";
import { container } from "tsyringe";
import { fileURLToPath } from "url";

DIService.engine = tsyringeDependencyRegistryEngine.setInjector(container);

export class Main {
    private static client: Client;

    static async start(): Promise<void> {
        Main.client = new Client({
            intents: [
                IntentsBitField.Flags.Guilds,
                IntentsBitField.Flags.GuildMembers,
                IntentsBitField.Flags.GuildMessages,
            ],
            botGuilds: [
                (client) => {
                    const ids = (process.env.GUILD_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);
                    return ids.length ? ids : client.guilds.cache.map((guild) => guild.id);
                },
            ],
            silent: !!process.env.DISCORDX_SILENT
        })

        Main.client.once(Events.ClientReady, async (client) => {
            logger.info(`🤖 Logado como ${client.user.tag} (application ${client.application.id})`);

            const clientId = process.env.CLIENT_ID;
            if (clientId && clientId !== client.application.id) {
                logger.warn(`⚠️ CLIENT_ID (${clientId}) não bate com o token (${client.application.id}). Confira o .env.`);
            }
            logger.info(`🔗 Convite: https://discord.com/oauth2/authorize?client_id=${clientId ?? client.application.id}&scope=bot+applications.commands`);
            logger.debug(`Guilds: ${client.guilds.cache.map((g) => `${g.name} (${g.id})`).join(", ") || "nenhuma"}`);

            if (process.env.DISCORDX_CLEAR) {
                logger.info("limpando application commands (globais e de guild)... 🌸");
                await Main.client.clearApplicationCommands();
                await Main.client.clearApplicationCommands(
                    ...client.guilds.cache.map((guild) => guild.id)
                );
            }

            await Main.client.initApplicationCommands();
            logger.info(`✅ ${Main.client.applicationCommands.length} comandos registrados nas guilds.`);

            await connection();
            logger.info("everyday i imagine a future where i can be with you 🌸");

            // Function to send package updates every 5 minutes.
            setInterval(
                async () => {
                    updates(Main.client);
                },
                5 * 60 * 1000 /* 5 x 60 seconds x 1000 ms == 5 minutes */,
            );
        })

        Main.client.on(Events.InteractionCreate, (interaction) => {
            logger.debug(
                `interação recebida: ${interaction.isChatInputCommand() ? `/${interaction.commandName}` : interaction.type} de ${interaction.user.tag} em ${interaction.guildId ?? "DM"}`,
            );
            Main.client.executeInteraction(interaction);
        })

        const __dirname = dirname(fileURLToPath(import.meta.url));
        await importx(`${__dirname}/commands/**/*.{js,ts}`);

        if (!process.env.DISCORD_TOKEN) {
            logger.error("Token do Discord Bot não encontrado.");
            throw Error(
                "Não foi possível encontrar o Token do Discord Bot no seu arquivo .env.",
            );
        }

        if (!process.env.SHOPEE_COOKIE) {
            logger.error(
                "Cookie da Shopee não encontrado, encomendas desse tipo não serão rastreadas.",
            );
        }

        if (!process.env.NTFY_SLUG) {
            logger.info(
                "📱Endereço do Ntfy não encontrado no .env. Notificações push não serão habilitadas.",
            );
        }

        Main.client.on(Events.GuildCreate, async (guild) => {
            logger.info(`➕ Entrei na guild ${guild.name} (${guild.id}), registrando comandos...`);
            await Main.client.initGuildApplicationCommands(guild.id, Main.client.applicationCommands);
        });

        Main.client.on(Events.Error, (err) => logger.error(`Erro no client: ${err.message}`));

        logger.debug("fazendo login no Discord...");
        await Main.client.login(process.env.DISCORD_TOKEN);
    }
}

void Main.start()