const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
app.use(cors());
app.use(express.json());

// 🔥 Read API key from environment variable
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Health check route
app.get('/', (req, res) => {
  res.send('Backend is up ✅');
});

// AI caption + hashtag generator
app.post('/generate', async (req, res) => {
  console.log('Incoming /generate request:', req.body);

  try {
    const { topic, tone } = req.body;

    if (!topic) {
      return res.status(400).json({ error: 'Missing topic' });
    }

    const toneText = tone || 'casual';

    const prompt = `
You are an assistant that writes short social media captions and hashtag sets.

User topic: "${topic}"
Tone: ${toneText}

1. Generate 5 different short captions in the requested tone. Each under 120 characters.
2. Generate 3 sets of hashtags, each with 8–15 tags, optimized for Instagram/TikTok discovery.
3. Do NOT include explanations or extra text.

Respond ONLY in **pure JSON** exactly like this:

{
  "captions": ["caption 1", "caption 2", "caption 3", "caption 4", "caption 5"],
  "hashtag_sets": [
    "#tag1 #tag2 #tag3 ...",
    "#tagA #tagB #tagC ...",
    "#tagX #tagY #tagZ ..."
  ]
}
`;

    const response = await client.responses.create({
      model: 'gpt-4.1-mini',
      input: prompt,
      max_output_tokens: 600,
    });

    const raw = response.output[0].content[0].text;
    console.log('Raw AI output:', raw);

    // Try to extract JSON from the AI output safely
    const first = raw.indexOf('{');
    const last = raw.lastIndexOf('}');
    if (first === -1 || last === -1) {
      return res.status(500).json({
        error: 'AI did not return JSON',
        raw,
      });
    }

    const jsonString = raw.slice(first, last + 1);
    let data;
    try {
      data = JSON.parse(jsonString);
    } catch (err) {
      console.error('JSON parse error:', err);
      return res.status(500).json({
        error: 'Failed to parse AI JSON',
        raw: jsonString,
      });
    }

    if (!Array.isArray(data.captions) || !Array.isArray(data.hashtag_sets)) {
      return res.status(500).json({
        error: 'AI JSON missing fields',
        raw: data,
      });
    }

    return res.json({
      captions: data.captions,
      hashtag_sets: data.hashtag_sets,
    });
  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend running on port ${PORT}`);
});

