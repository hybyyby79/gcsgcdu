const fs = require('fs');
const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType
} = require('discord.js');

module.exports = (token) => {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent
    ]
  });

  const PREFIX = '$';
  const COINS_FILE = './coins.json';
  const KAT_WORDS = ['سيف', 'برق', 'ظلام', 'قمر', 'موج', 'نار', 'سحاب', 'صقر'];

  function loadCoins() {
    if (!fs.existsSync(COINS_FILE)) fs.writeFileSync(COINS_FILE, '{}');
    return JSON.parse(fs.readFileSync(COINS_FILE, 'utf8'));
  }

  function saveCoins(data) {
    fs.writeFileSync(COINS_FILE, JSON.stringify(data, null, 2));
  }

  client.once('ready', () => console.log(`[2] Games bot online: ${client.user.tag}`));

  client.on('messageCreate', async (message) => {
    if (!message.guild || message.author.bot || !message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = args.shift()?.toLowerCase();
    const coins = loadCoins();
    const uid = message.author.id;
    coins[uid] = coins[uid] ?? 500;

    if (cmd === 'coins') return message.reply(`رصيدك: **${coins[uid]}**`);

    if (cmd === 'roulette') {
      const bet = parseInt(args[0], 10);
      const choice = (args[1] || '').toLowerCase();
      if (!bet || bet <= 0 || bet > coins[uid] || !['red', 'black'].includes(choice)) {
        return message.reply('الاستخدام: `$roulette 100 red` أو `black`');
      }
      const rolled = Math.random() < 0.48 ? 'red' : 'black';
      if (rolled === choice) {
        coins[uid] += bet;
        saveCoins(coins);
        return message.reply(`النتيجة **${rolled}** — فزت **+${bet}** (رصيدك: ${coins[uid]})`);
      } else {
        coins[uid] -= bet;
        saveCoins(coins);
        return message.reply(`النتيجة **${rolled}** — خسرت **-${bet}** (رصيدك: ${coins[uid]})`);
      }
    }

    if (cmd === 'kat') {
      const word = KAT_WORDS[Math.floor(Math.random() * KAT_WORDS.length)];
      await message.reply(`أسرع واحد يكتب: **${word}**`);
      const collector = message.channel.createMessageCollector({
        filter: (m) => !m.author.bot && m.content.trim() === word,
        time: 15000,
        max: 1
      });
      collector.on('collect', (m) => {
        coins[m.author.id] = (coins[m.author.id] ?? 500) + 150;
        saveCoins(coins);
        m.reply(`فاز ${m.author} وأخذ **150** نقطة.`);
      });
    }

    if (cmd === 'xo') {
      const opponent = message.mentions.users.first();
      if (!opponent || opponent.bot || opponent.id === message.author.id) {
        return message.reply('منشن لاعب آخر: `$xo @user`');
      }
      const board = Array(9).fill(null);
      let turn = message.author.id;
      const players = { [message.author.id]: 'X', [opponent.id]: 'O' };

      const makeRows = (disabled = false) => {
        const rows = [];
        for (let r = 0; r < 3; r++) {
          const row = new ActionRowBuilder();
          for (let c = 0; c < 3; c++) {
            const idx = r * 3 + c;
            const val = board[idx];
            row.addComponents(
              new ButtonBuilder()
                .setCustomId(`xo_${idx}`)
                .setLabel(val || '·')
                .setStyle(val === 'X' ? ButtonStyle.Danger : val === 'O' ? ButtonStyle.Primary : ButtonStyle.Secondary)
                .setDisabled(disabled || Boolean(val))
            );
          }
          rows.push(row);
        }
        return rows;
      };

      const checkWin = () => {
        const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        for (const [a,b,c] of lines) {
          if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
        }
        return board.every(Boolean) ? 'DRAW' : null;
      };

      const msg = await message.reply({
        content: `XO: ${message.author} (X) ضد ${opponent} (O) — الدور على <@${turn}>`,
        components: makeRows()
      });

      const collector = msg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 120000
      });

      collector.on('collect', async (i) => {
        if (i.user.id !== turn) return i.reply({ content: 'مو دورك.', ephemeral: true });
        const idx = parseInt(i.customId.split('_')[1], 10);
        board[idx] = players[turn];
        const res = checkWin();
        if (res) {
          collector.stop();
          const text = res === 'DRAW' ? 'تعادل!' : `الفائز: <@${turn}> (${res})`;
          return i.update({ content: text, components: makeRows(true) });
        }
        turn = turn === message.author.id ? opponent.id : message.author.id;
        await i.update({
          content: `XO: ${message.author} (X) ضد ${opponent} (O) — الدور على <@${turn}>`,
          components: makeRows()
        });
      });
    }
  });

  client.login(token);
};