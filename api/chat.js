
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are supported."
    });
  }

  try {
    const apiKey = process.env.CLIENT_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Missing CLIENT_KEY environment variable in Vercel."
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
        error: "Message is too long. Please shorten it."
      });
    }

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
              text: "You are StormX, a helpful, intelligent personal AI assistant. Give clear, thoughtful and useful answers."
            }]
          },
          contents: [{
            role: "user",
            parts: [{ text: message.trim() }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const result = await googleResponse.json();

    if (!googleResponse.ok) {
      const googleError = result.error?.message ||
        "Google Gemini returned an error.";

      console.error("Gemini API error:", googleError);

      return res.status(502).json({
        error: "Gemini error: " + googleError
      });
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Gemini returned no text. Check the model response."
      });
    }

    return res.status(200).json({
      reply: reply,
      model: "gemini-2.5-flash"
    });

  } catch (error) {
    console.error("StormX server error:", error.message);

    return res.status(500).json({
      error: "StormX server error: " + error.message
    });
  }
}
