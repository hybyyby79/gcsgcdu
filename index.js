require('dotenv').config();

if (process.env.TOKEN_SYSTEM) {
  require('./systemRank')(process.env.TOKEN_SYSTEM);
}

if (process.env.TOKEN_GAMES) {
  require('./games')(process.env.TOKEN_GAMES);
}

if (process.env.TOKEN_VOICE) {
  require('./tempVoice')(process.env.TOKEN_VOICE, {
    HUB_CHANNEL_ID: process.env.HUB_CHANNEL_ID,
    CATEGORY_ID: process.env.CATEGORY_ID || null
  });
}