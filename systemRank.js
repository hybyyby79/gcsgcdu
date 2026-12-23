const fs = require('fs');
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  ChannelType
} = require('discord.js');

module.exports = (token) => {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers
    ]
  });

  const PREFIX = '!';
  const DATA_FILE = './data.json';
  const COOLDOWN_MS = 45000;
  const cooldowns = new Map();

  function loadData() {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify({ xp: {}, warns: {}, logChannel: null }, null, 2));
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  }

  function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  }

  function calcLevel(xp) {
    return Math.floor(0.1 * Math.sqrt(xp));
  }

  async function sendLog(guild, embed) {
    const data = loadData();
    if (!data.logChannel) return;
    const ch = guild.channels.cache.get(data.logChannel);
    if (ch) await ch.send({ embeds: [embed] }).catch(() => {});
  }

  client.once('ready', () => console.log(`[1] System & Rank online: ${client.user.tag}`));

  client.on('messageDelete', async (msg) => {
    if (!msg.guild || msg.author?.bot) return;
    const embed = new EmbedBuilder()
      .setColor(0xff4d4d)
      .setTitle('حذف رسالة')
      .addFields(
        { name: 'العضو', value: `${msg.author} (${msg.author.id})`, inline: true },
        { name: 'الروم', value: `${msg.channel}`, inline: true },
        { name: 'المحتوى', value: msg.content?.slice(0, 1000) || 'مرفق/إيمبد' }
      )
      .setTimestamp();
    await sendLog(msg.guild, embed);
  });

  client.on('messageCreate', async (message) => {
    if (!message.guild || message.author.bot) return;

    const data = loadData();
    const key = `${message.guild.id}_${message.author.id}`;
    const last = cooldowns.get(key) || 0;

    if (Date.now() - last >= COOLDOWN_MS) {
      cooldowns.set(key, Date.now());
      const prevXp = data.xp[key] || 0;
      const prevLv = calcLevel(prevXp);
      const gain = Math.floor(Math.random() * 16) + 10;
      const nextXp = prevXp + gain;
      data.xp[key] = nextXp;
      saveData(data);

      const nextLv = calcLevel(nextXp);
      if (nextLv > prevLv) {
        message.channel.send(`مبروك ${message.author}، وصلت للمستوى **${nextLv}**`).catch(() => {});
      }
    }

    if (!message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = args.shift()?.toLowerCase();

    if (cmd === 'rank') {
      const target = message.mentions.users.first() || message.author;
      const xp = data.xp[`${message.guild.id}_${target.id}`] || 0;
      const level = calcLevel(xp);
      const nextLevelXp = Math.pow((level + 1) / 0.1, 2);
      const embed = new EmbedBuilder()
        .setColor(0x1f242d)
        .setTitle(`رانك ${target.username}`)
        .addFields(
          { name: 'المستوى', value: `${level}`, inline: true },
          { name: 'XP', value: `${xp} / ${Math.ceil(nextLevelXp)}`, inline: true }
        );
      return message.reply({ embeds: [embed] });
    }

    if (cmd === 'setlog') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) return;
      const ch = message.mentions.channels.first();
      if (!ch || ch.type !== ChannelType.GuildText) return message.reply('منشن روم نصي.');
      data.logChannel = ch.id;
      saveData(data);
      return message.reply(`تم ضبط روم اللوق: ${ch}`);
    }

    if (cmd === 'warn') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
      const member = message.mentions.members.first();
      if (!member) return message.reply('منشن العضو.');
      const reason = args.slice(1).join(' ') || 'بدون سبب';
      const wKey = `${message.guild.id}_${member.id}`;
      data.warns[wKey] = (data.warns[wKey] || 0) + 1;
      saveData(data);
      await message.reply(`تم تحذير ${member.user.tag} (المجموع: ${data.warns[wKey]}) — ${reason}`);
    }

    if (cmd === 'clear') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
      const count = Math.min(Math.max(parseInt(args[0], 10) || 1, 1), 100);
      const deleted = await message.channel.bulkDelete(count, true);
      const reply = await message.channel.send(`تم حذف ${deleted.size} رسالة.`);
      setTimeout(() => reply.delete().catch(() => {}), 3000);
    }
  });

  client.login(token);
};