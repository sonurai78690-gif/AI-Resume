import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: AI Assisted Resume Generation and Polish
  app.post("/api/gemini/generate", async (req, res) => {
    try {
      const { prompt, mode } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.status(500).json({
          error: "Gemini API key is not configured in this environment. Please set GEMINI_API_KEY in the Secrets panel."
        });
      }

      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      if (mode === "fullResume") {
        const systemInstruction = "You are a professional resume generator. Given basic user professional history, generate a highly structured and elegant resume with realistic, expanded specifications in a valid JSON schema. Make sure everything flows elegantly and fits standard ATS optimization styles. Do NOT use markdown code blocks like ```json in your response, just return the raw JSON object.";

        const promptSchema = `
        Given the following rough outline details: "${prompt}"

        Generate a complete expert resume. You must return EXACTLY this JSON structure:
        {
          "title": "A short descriptive title",
          "personalInfo": {
            "fullName": "Name",
            "email": "Email",
            "phone": "Phone number",
            "website": "LinkedIn/GitHub or Portfolio Link",
            "location": "City, State/Country",
            "title": "Target Job Title",
            "summary": "An impressive 3-4 sentence professional executive summary"
          },
          "experience": [
            {
              "company": "Company Name",
              "role": "Role Name",
              "startDate": "YYYY-MM",
              "endDate": "YYYY-MM or Present",
              "current": true,
              "description": "Write 3 highly qualitative accomplishments (actions + results), separated by a newline character '\\n'. Do not include raw bullet dots, just write paragraphs.",
              "location": "City, State/Country"
            }
          ],
          "education": [
            {
              "school": "University/School Name",
              "degree": "Degree (e.g. B.S., MBA)",
              "fieldOfStudy": "Major field",
              "startDate": "YYYY-MM",
              "endDate": "YYYY-MM",
              "description": "Key achievements or GPA if high",
              "location": "City, State/Country"
            }
          ],
          "skills": ["Skill 1", "Skill 2", "Skill 3", "Skill 4", "Skill 5", "Skill 6", "Skill 7"],
          "projects": [
            {
              "name": "Project Name",
              "description": "High-impact description of what you built, incorporating modern technologies and specific tools used.",
              "url": "Project source link or demo link",
              "technologies": "React, TypeScript, Node.js"
            }
          ]
        }`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: promptSchema,
          config: {
            systemInstruction,
            responseMimeType: "application/json"
          }
        });

        return res.json({ result: response.text });
      } else {
        // Content improver (Summary Writer or Experience Bullets Polisher)
        const systemInstruction = "You are an expert executive resume writer and copywriter. Rewrite user inputs to make them read with a strong active posture, high-impact verbs, and measurable terms. Maintain a highly professional and elegant tone.";

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            systemInstruction
          }
        });

        return res.json({ result: response.text });
      }

    } catch (err: any) {
      console.error("AI service failure:", err);
      return res.status(500).json({ error: err.message || "An exception occurred calling the AI assistant system." });
    }
  });

  // Integration of Vite middleware for Hot-Reload and Frontend Asset serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server launched successfully on port ${PORT}`);
  });
}

startServer();
