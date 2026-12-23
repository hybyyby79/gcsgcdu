const {
  Client,
  GatewayIntentBits,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType
} = require('discord.js');

module.exports = (token, config = {}) => {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent
    ]
  });

  const HUB_CHANNEL_ID = config.HUB_CHANNEL_ID;
  const CATEGORY_ID = config.CATEGORY_ID || null;
  const tempOwners = new Map();

  client.once('ready', () => console.log(`[3] Temp Voice online: ${client.user.tag}`));

  client.on('voiceStateUpdate', async (oldState, newState) => {
    if (newState.channelId === HUB_CHANNEL_ID && oldState.channelId !== HUB_CHANNEL_ID) {
      const guild = newState.guild;
      const member = newState.member;

      const channel = await guild.channels.create({
        name: `Room • ${member.user.username}`,
        type: ChannelType.GuildVoice,
        parent: CATEGORY_ID || newState.channel?.parentId || null,
        permissionOverwrites: [
          { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] },
          { id: member.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers] }
        ]
      });

      tempOwners.set(channel.id, member.id);
      await member.voice.setChannel(channel).catch(() => {});

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tv_lock').setLabel('قفل/فتح').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tv_limit').setLabel('حد 2').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('tv_claim').setLabel('سحب الملكية').setStyle(ButtonStyle.Success)
      );

      const panel = await channel.send({ content: `تحكم الروم — المالك: ${member}`, components: [row] });
      const collector = panel.createMessageComponentCollector({ componentType: ComponentType.Button });

      collector.on('collect', async (i) => {
        const vc = i.member?.voice?.channel;
        if (!vc || vc.id !== channel.id) return i.reply({ content: 'ادخل الروم أولاً.', ephemeral: true });

        const ownerId = tempOwners.get(vc.id);
        if (i.customId === 'tv_claim') {
          if (vc.members.has(ownerId)) return i.reply({ content: 'المالك موجود داخل الروم.', ephemeral: true });
          tempOwners.set(vc.id, i.user.id);
          return i.reply({ content: 'صارت ملكية الروم لك.', ephemeral: true });
        }

        if (i.user.id !== ownerId) return i.reply({ content: 'للمالك فقط.', ephemeral: true });

        if (i.customId === 'tv_lock') {
          const everyone = guild.roles.everyone.id;
          const current = vc.permissionsFor(everyone)?.has(PermissionFlagsBits.Connect);
          await vc.permissionOverwrites.edit(everyone, { Connect: !current });
          return i.reply({ content: !current ? 'تم فتح الروم.' : 'تم قفل الروم.', ephemeral: true });
        }

        if (i.customId === 'tv_limit') {
          const nextLimit = vc.userLimit === 2 ? 0 : 2;
          await vc.setUserLimit(nextLimit);
          return i.reply({ content: nextLimit ? 'تم تحديد الروم بـ 2.' : 'تم إزالة الحد.', ephemeral: true });
        }
      });
    }

    if (oldState.channel && tempOwners.has(oldState.channelId) && oldState.channel.members.size === 0) {
      tempOwners.delete(oldState.channelId);
      await oldState.channel.delete().catch(() => {});
    }
  });

  client.login(token);
};