const express = require("express");
const app = express();
const PORT = 3000;

// Simulate API calls - DO NOT MODIFY
const callModel = async (modelName, delay, successRate) => {
  await new Promise((r) => setTimeout(r, delay));
  if (Math.random() > successRate) throw new Error(`${modelName} failed`);
  return {
    model: modelName,
    confidence: 0.5 + Math.random() * 0.5,
    result: Math.random() > 0.5 ? "Human" : "AI",
  };
};

const modelA = () => callModel("ModelA", 1000, 0.9);
const modelB = () => callModel("ModelB", 2000, 0.7);
const modelC = () => callModel("ModelC", 3000, 0.95);

const QUESTIONS = [
  "Tell me about yourself",
  "Why this company?",
  "Greatest weakness?",
  "Describe a challenge you solved",
  "Where do you see yourself in 5 years?",
];

async function detectWithFallback(question, { logFailures = true } = {}) {
  const start = Date.now();
  const failures = [];

  try {
    const res = await modelA();
    return { question, ...res, timeTaken: Date.now() - start, failures };
  } catch (e) {
    if (logFailures) failures.push({ model: "ModelA", error: e.message });
  }

  try {
    const res = await modelB();
    return { question, ...res, timeTaken: Date.now() - start, failures };
  } catch (e) {
    if (logFailures) failures.push({ model: "ModelB", error: e.message });
  }

  try {
    const res = await modelC();
    return { question, ...res, timeTaken: Date.now() - start, failures };
  } catch (e) {
    if (logFailures) failures.push({ model: "ModelC", error: e.message });
  }

  const timeTaken = Date.now() - start;
  const err = new Error("All models failed");
  err.details = { question, failures, timeTaken };
  throw err;
}

app.get("/results", async (req, res) => {
  const { question } = req.query;

  if (question) {
    if (!QUESTIONS.includes(question)) {
      return res.status(400).json({
        error: "Invalid question. Use one of the below questions.",
        questions: QUESTIONS,
      });
    }
    try {
      const result = await detectWithFallback(question);
      return res.json([result]);
    } catch (e) {
      return res.status(503).json({ error: e.message, ...e.details });
    }
  }

  const settled = await Promise.allSettled(
    QUESTIONS.map((q) => detectWithFallback(q))
  );
  const output = settled.map((p, i) => {
    if (p.status === "fulfilled") return p.value;
    const { question: q, timeTaken, failures } = p.reason?.details || {};
    return {
      question: q || QUESTIONS[i],
      error: p.reason?.message || "Unknown error",
      timeTaken,
      failures,
    };
  });

  res.json(output);
});

app.get("/", (_req, res) => {
  res.send("AI Detection Results API: GET /results or /results?question=...");
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
