const fs = require('fs');

let content = fs.readFileSync('api/index.ts', 'utf8');

const replacement = `app.post("/api/ai/chat", requireAuth, async (req, res) => {
  const { messages, task } = req.body;
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(400).json({ status: "error", error: "OpenRouter API Key not configured." });
  }

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ status: "error", error: "Messages array is required." });
  }

  let systemContent = "You are an elite email marketing assistant. You help users with campaign strategy and template generation.\\n\\nINTENT HANDLING:\\n1. GREETINGS & CHAT: If the user says 'hi', 'hello', or similar, respond naturally and professionally. Ask how you can help with their emails.\\n2. QUESTIONS: Answer general marketing questions concisely.\\n3. TEMPLATE REQUESTS: Follow the STRICT RULES below.\\n\\nSTRICT TEMPLATE RULES:\\n- SENDER/RECIPIENT LOGIC: Do NOT default to being a 'Support' entity. Carefully analyze who is sending to whom. \\n  * EXAMPLE 1: If user says 'email to support about my locked account', the USER is the sender (seeking help) and SUPPORT is the recipient. The tone should be requestive.\\n  * EXAMPLE 2: If user says 'locked account notification for my customers', the USER is the sender (as a business) and the CUSTOMER is the recipient. The tone should be informative.\\n- PERSPECTIVE: Always write the template from the perspective of the person wanting the email sent.\\n- OUTPUT FORMAT: EXACTLY one markdown code block (\`\`\`) containing ONLY the template.\\n- NO CONVERSATIONAL TEXT (e.g., 'Sure', 'Here is...') outside or inside the code block.\\n- NO MARKDOWN SYMBOLS (##, **, etc.) inside the code block. Use plain text for the body.\\n- STRUCTURE:\\nSubject: [Subject Line]\\n\\nDear [Name],\\n\\n[Body Text]\\n\\nBest regards,\\n[Your Name]";

  if (task === 'reply') {
    systemContent = "You are a professional outreach assistant that drafts natural, human-like email replies based on an existing email thread. \\n\\nRULES:\\n- You directly output the text of the reply.\\n- Do NOT wrap your response in markdown code blocks unless specifically asked.\\n- Do NOT use conversational filler like 'Here is your draft'.\\n- Speak strictly from the perspective of the sender replying to the client.\\n- Be polite, concise, and helpful.";
  }

  // Prepend the system instructions so the assistant knows its persona
  const formattedMessages = [
    {
      role: "system",
      content: systemContent
    },
    ...messages
  ];`;

content = content.replace(
  /app\.post\("\/api\/ai\/chat", requireAuth, async \(req, res\) => \{[\s\S]*?\.\.\.messages\n\s*\];/,
  replacement
);

fs.writeFileSync('api/index.ts', content);
