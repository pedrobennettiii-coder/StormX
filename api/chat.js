
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are supported."
    });
  }

  try {
    // Get and validate the Gemini API key
    const apiKey = process.env.CLIENT_KEY?.trim();

    if (!apiKey) {
      return res.status(500).json({
        error: "CLIENT_KEY is missing from Vercel."
      });
    }

    if (
      apiKey.includes("Your Google AI Studio API key") ||
      apiKey.includes("Key: CLIENT_KEY") ||
      apiKey.includes("Environment:") ||
      /[\r\n]/.test(apiKey)
    ) {
      return res.status(500).json({
        error: "CLIENT_KEY contains setup instructions or invalid characters. Replace its value in Vercel with your actual Google AI Studio API key."
      });
    }

    let body = req.body;

    if (typeof body === "string") {
      body = JSON.parse(body);
    }

    const message = body?.message;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    if (message.length > 20000) {
      return res.status(400).json({
        error: "Message is too long."
      });
    }

    // Connect to Google Gemini
    const googleResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are StormX, an intelligent, helpful, capable personal AI assistant. Provide thoughtful, detailed, accurate and useful responses. Be conversational and adaptable."
            }]
          },
          contents: [{
            role: "user",
            parts: [{
              text: message.trim()
            }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096
          }
        })
      }
    );

    const result = await googleResponse.json();

    if (!googleResponse.ok) {
      console.error("Gemini API returned status:", googleResponse.status);

      return res.status(502).json({
        error: "Gemini API error: " +
          (result.error?.message || "Unknown Google API error.")
      });
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Gemini returned no text."
      });
    }

    return res.status(200).json({
      reply,
      model: "gemini-2.5-flash",
      status: "success"
    });

  } catch (error) {
    console.error("StormX backend error:", error.message);

    return res.status(500).json({
      error: "StormX server error: " + error.message
    });
  }
}
