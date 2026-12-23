const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder
} = require('discord.js');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const TOKEN = process.env.DISCORD_TOKEN;

const SERVERS = {
  '1569144890477117492': '1585109810410430474',
  '1565879101305262160': '1585125040188424364'
};

const pending = new Map();

const commands = [
  new SlashCommandBuilder()
    .setName('feedback')
    .setDescription('Avalie sua experiência com a G2 TEXTURES')
];

client.once('clientReady', async () => {
  console.log(`🔴 G2 FEEDBACK ONLINE: ${client.user.tag}`);

  const rest = new REST({ version: '10' }).setToken(TOKEN);

  for (const guildId of Object.keys(SERVERS)) {
    await rest.put(
      Routes.applicationGuildCommands(client.user.id, guildId),
      { body: commands.map(c => c.toJSON()) }
    );
  }

  console.log('✅ Comando registrado nos dois servidores!');
});

client.on('interactionCreate', async interaction => {
  if (!interaction.guildId || !SERVERS[interaction.guildId]) return;

  if (interaction.isChatInputCommand() &&
      interaction.commandName === 'feedback') {

    const embed = new EmbedBuilder()
      .setColor('#E50914')
      .setTitle('🔴 G2 TEXTURES | AVALIAÇÕES')
      .setDescription(
        '**Sua opinião faz a diferença!**\n\n' +
        'Comprou conosco? Queremos saber como foi sua experiência.\n\n' +
        'Clique no botão abaixo para enviar seu feedback.'
      )
      .addFields({
        name: '⭐ Sua avaliação',
        value: 'Avalie de 1 a 5 estrelas e compartilhe sua opinião.'
      })
      .setFooter({
        text: 'G2 TEXTURES • Qualidade e confiança.'
      });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('send_feedback')
        .setLabel('Enviar feedback')
        .setEmoji('📝')
        .setStyle(ButtonStyle.Danger)
    );

    return interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }

  if (interaction.isButton() &&
      interaction.customId === 'send_feedback') {

    const modal = new ModalBuilder()
      .setCustomId('feedback_modal')
      .setTitle('G2 TEXTURES • Feedback');

    const product = new TextInputBuilder()
      .setCustomId('product')
      .setLabel('Qual produto você comprou?')
      .setPlaceholder('Digite o nome do produto')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    const comment = new TextInputBuilder()
      .setCustomId('comment')
      .setLabel('Como foi sua experiência?')
      .setPlaceholder('Conte sua experiência com a G2...')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(1000);

    modal.addComponents(
      new ActionRowBuilder().addComponents(product),
      new ActionRowBuilder().addComponents(comment)
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() &&
      interaction.customId === 'feedback_modal') {

    const data = {
      guildId: interaction.guildId,
      product: interaction.fields.getTextInputValue('product'),
      comment: interaction.fields.getTextInputValue('comment')
    };

    pending.set(interaction.user.id, data);

    const menu = new StringSelectMenuBuilder()
      .setCustomId('feedback_rating')
      .setPlaceholder('⭐ Escolha sua nota')
      .addOptions(
        [1, 2, 3, 4, 5].map(n => ({
          label: `${n} estrela${n > 1 ? 's' : ''}`,
          value: String(n),
          emoji: '⭐'
        }))
      );

    return interaction.reply({
      content: '**🔴 G2 TEXTURES**\n\nAgora escolha sua avaliação:',
      components: [
        new ActionRowBuilder().addComponents(menu)
      ],
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() &&
      interaction.customId === 'feedback_rating') {

    const data = pending.get(interaction.user.id);

    if (!data || data.guildId !== interaction.guildId) {
      return interaction.reply({
        content: 'Seu formulário expirou. Tente novamente!',
        ephemeral: true
      });
    }

    await interaction.deferUpdate();

    try {
      const channel = await client.channels.fetch(
        SERVERS[data.guildId]
      );

      if (!channel || !channel.isTextBased()) {
        throw new Error('Canal de feedback não encontrado.');
      }

      const rating = Number(interaction.values[0]);

      const embed = new EmbedBuilder()
        .setColor('#E50914')
        .setTitle('🔴 NOVO FEEDBACK | G2 TEXTURES')
        .setDescription('Uma nova avaliação foi enviada!')
        .addFields(
          {
            name: '📦 Produto adquirido',
            value: data.product
          },
          {
            name: '💬 Comentário',
            value: data.comment
          },
          {
            name: '⭐ Avaliação',
            value: '⭐'.repeat(rating) + ` (${rating}/5)`
          },
          {
            name: '👤 Cliente',
            value: `${interaction.user}`
          },
          {
            name: '🏷️ Servidor',
            value: interaction.guild.name
          }
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setFooter({
          text: 'G2 TEXTURES • Obrigado pela confiança!'
        })
        .setTimestamp();

      await channel.send({ embeds: [embed] });

      pending.delete(interaction.user.id);

      return interaction.editReply({
        content: '✅ **Feedback enviado com sucesso!**\nObrigado por avaliar a G2 TEXTURES. 🔴',
        components: []
      });

    } catch (error) {
      console.error('Erro ao enviar feedback:', error);

      return interaction.editReply({
        content: '❌ Não foi possível enviar seu feedback. Avise a equipe.',
        components: []
      });
    }
  }
});

if (!TOKEN) {
  throw new Error('Configure DISCORD_TOKEN nas variáveis de ambiente.');
}

client.login(TOKEN);
