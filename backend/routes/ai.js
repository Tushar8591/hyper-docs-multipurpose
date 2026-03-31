const express = require('express');
const router = express.Router();
const { OpenAI } = require('openai');
const auth = require('../middleware/auth');
const File = require('../models/File');

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-placeholder'
});

router.use(auth);

// Helper to check for placeholder key
const checkApiKey = (res) => {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-placeholder-key-for-now') {
        return res.status(401).json({ msg: 'OpenAI API Key is missing or using placeholder. Please update your .env file.' });
    }
    return true;
};

// Universal AI Chat / Assistant
router.post('/chat', async (req, res) => {
  if (checkApiKey(res) !== true) return;
  try {
    const { message, context, type } = req.body;
    
    // System prompt based on context
    let systemPrompt = "You are a helpful productivity assistant. ";
    if (type === 'document') systemPrompt += "You are helping the user write and edit a document.";
    if (type === 'spreadsheet') systemPrompt += "You are helping the user analyze data in a spreadsheet.";
    if (type === 'presentation') systemPrompt += "You are helping the user design and structure a slide presentation.";

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Context: ${JSON.stringify(context)}\n\nUser Message: ${message}` }
      ]
    });

    res.json({ reply: response.choices[0].message.content });
  } catch (err) {
    console.error('AI Chat Error:', err);
    res.status(500).json({ msg: 'AI processing failed' });
  }
});

// Specialized Task: Summarize Document
router.post('/summarize', async (req, res) => {
  if (checkApiKey(res) !== true) return;
  try {
    const { content } = req.body;
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Summarize the following text concisely." },
        { role: "user", content }
      ]
    });
    res.json({ summary: response.choices[0].message.content });
  } catch (err) {
    res.status(500).json({ msg: 'Summarization failed' });
  }
});

// Specialized Task: Generate Slides from Text
router.post('/generate-slides', async (req, res) => {
  if (checkApiKey(res) !== true) return;
  try {
    const { topic, docContent } = req.body;
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Generate a presentation structure (JSON) from the following content. Output MUST be a JSON array of slide objects: [{id, title, objects: [{type: 'text', text: '...'}, {type: 'rect', fill: '...'}] }]" },
        { role: "user", content: `Topic: ${topic}\n\nContent: ${docContent}` }
      ],
      response_format: { type: "json_object" }
    });
    
    const parsed = JSON.parse(response.choices[0].message.content);
    res.json(parsed.slides || parsed);
  } catch (err) {
    res.status(500).json({ msg: 'Slide generation failed' });
  }
});

module.exports = router;
