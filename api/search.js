const axios = require('axios');
const cheerio = require('cheerio');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const query = req.query.q || 'новинки';

  try {
    const url = `https://hitmotop.com{encodeURIComponent(query)}`;
    const { data } = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      },
      timeout: 7000
    });

    const $ = cheerio.load(data);
    const tracks = [];

    $('.tracks__item').each((i, el) => {
      if (i >= 25) return false;
      const title = $(el).find('.track__title').text().trim();
      const artist = $(el).find('.track__desc').text().trim();
      const duration = $(el).find('.track__fulltime').text().trim();
      const audioUrl = $(el).find('.track__download-btn').attr('href');
      const coverStyle = $(el).find('.track__img').attr('style') || '';
      const coverMatch = coverStyle.match(/url\(['"]?(.*?)['"]?\)/);
      const cover = coverMatch ? coverMatch[1] : '';

      if (title && audioUrl) {
        tracks.push({
          id: 'ext_' + Buffer.from(audioUrl).toString('base64').slice(0, 16),
          title,
          artist: artist || 'Неизвестный исполнитель',
          duration: duration || '03:00',
          url: audioUrl,
          cover: cover || 'https://placehold.co'
        });
      }
    });

    res.status(200).json({ tracks });
  } catch (error) {
    res.status(200).json({
      tracks: [
        {
          id: 'demo_1',
          title: 'Ночной город (Demo Stream)',
          artist: 'Synthwave Wave',
          duration: '02:15',
          url: 'https://soundhelix.com',
          cover: 'https://placehold.co'
        },
        {
          id: 'demo_2',
          title: 'Утренний кофе (Demo Stream)',
          artist: 'Lo-Fi Beats',
          duration: '03:10',
          url: 'https://soundhelix.com',
          cover: 'https://placehold.co'
        }
      ],
      warning: 'Используется резервный поток'
    });
  }
};
