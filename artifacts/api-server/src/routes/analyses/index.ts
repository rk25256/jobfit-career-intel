import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, analysesTable } from "@workspace/db";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import {
  CreateAnalysisBody,
  GetAnalysisParams,
  SaveAnalysisParams,
  SaveAnalysisBody,
} from "@workspace/api-zod";
import { randomUUID } from "crypto";

const router: IRouter = Router();

// GET /analyses — list all saved analyses
router.get("/analyses", async (req, res): Promise<void> => {
  const analyses = await db
    .select({
      id: analysesTable.id,
      title: analysesTable.title,
      fitScore: analysesTable.fitScore,
      fitVerdict: analysesTable.fitVerdict,
      createdAt: analysesTable.createdAt,
      isSaved: analysesTable.isSaved,
    })
    .from(analysesTable)
    .orderBy(desc(analysesTable.createdAt));

  res.json(analyses);
});

// POST /analyses — create a new analysis via AI
router.post("/analyses", async (req, res): Promise<void> => {
  const parsed = CreateAnalysisBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { cvText, linkedInUrl, jobDescription, companyName, roleName } = parsed.data;

  if (!cvText || cvText.trim().length < 50) {
    res.status(400).json({ error: "CV text is too short. Please provide a complete CV." });
    return;
  }

  const targetDescription = jobDescription
    ? `Full Job Description:\n${jobDescription}`
    : `Company: ${companyName ?? "Unknown"}\nRole: ${roleName ?? "Unknown"}`;

  const linkedInContext = linkedInUrl
    ? `\nLinkedIn Profile URL: ${linkedInUrl} (use this as additional context if available)`
    : "";

  const systemPrompt = `You are a brutally honest career intelligence analyst. Your job is to give job seekers a rigorous, unvarnished assessment of their fit for a role — not flattery, not generic advice. You identify real gaps, real strengths, and give concrete, named resources.

You MUST respond with ONLY valid JSON — no markdown, no explanation, no preamble. The JSON must exactly match the schema provided.`;

  const userPrompt = `Analyse this candidate's fit for the following role.

${targetDescription}${linkedInContext}

CV/Resume:
${cvText.substring(0, 8000)}

Return a JSON object with this EXACT schema:
{
  "title": "Role Name @ Company Name",
  "fitScore": <integer 0-100>,
  "fitVerdict": "<STRONG FIT|MODERATE FIT|NOT READY>",
  "summary": "<2-3 sentence brutally honest verdict — name specific strengths and gaps>",
  "strengths": [
    { "title": "<specific strength>", "description": "<why this matters for the role, with evidence from CV>" }
  ],
  "gaps": [
    { "title": "<specific gap>", "description": "<what's missing and why it matters>", "severity": "<high|medium|low>" }
  ],
  "requirementsMatched": <integer — number of JD requirements the candidate clearly meets>,
  "totalRequirements": <integer — total requirements identified in JD>,
  "monthsToReady": <integer — realistic months to be competitive if not already strong fit>,
  "tailoredCV": [
    { "original": "<original CV bullet>", "tailored": "<rewritten with JD keywords and stronger framing>", "section": "<Experience|Projects|Skills|Education>" }
  ],
  "drills": [
    { "name": "<specific LeetCode problem name, system design topic, or behavioral question>", "type": "<leetcode|system-design|behavioral>", "difficulty": "<Easy|Medium|Hard|null>", "rationale": "<why this specific drill prepares for this role>" }
  ],
  "weeklyPlan": [
    { "week": 1, "focus": "<week theme>", "tasks": ["<specific actionable task>", "<another task>"] }
  ],
  "companyIntel": "<2-3 sentences about the company, their engineering culture, what they look for, recent news relevant to this role>"
}

Rules:
- fitScore: 80-100 = STRONG FIT, 50-79 = MODERATE FIT, 0-49 = NOT READY
- Provide 4-8 strengths with REAL evidence from the CV
- Provide 3-12 gaps — be honest and specific, not generic
- Provide 8-15 tailored CV bullets that use exact JD keywords  
- Provide 8-15 named drills (mix of leetcode, system design, behavioral)
- Provide 4-8 weeks of prep plan
- Be specific: name actual technologies, tools, companies, LeetCode problem names
- Never say "strong communication skills" or generic platitudes
- The tailoredCV should rewrite real bullets from the CV, not invent new ones`;

  let rawResponse = "";

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [{ role: "user", content: userPrompt }],
      system: systemPrompt,
    });

    const block = message.content[0];
    if (block.type !== "text") {
      res.status(500).json({ error: "AI returned unexpected response format" });
      return;
    }

    rawResponse = block.text.trim();

    // Strip any markdown code fences if present
    if (rawResponse.startsWith("```")) {
      rawResponse = rawResponse.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
    }

    const aiResult = JSON.parse(rawResponse);

    const id = randomUUID();

    const [analysis] = await db
      .insert(analysesTable)
      .values({
        id,
        title: aiResult.title ?? `${roleName ?? "Role"} @ ${companyName ?? "Company"}`,
        fitScore: Math.min(100, Math.max(0, parseInt(aiResult.fitScore) || 0)),
        fitVerdict: aiResult.fitVerdict ?? "NOT READY",
        summary: aiResult.summary ?? "",
        strengths: aiResult.strengths ?? [],
        gaps: aiResult.gaps ?? [],
        requirementsMatched: parseInt(aiResult.requirementsMatched) || 0,
        totalRequirements: parseInt(aiResult.totalRequirements) || 0,
        monthsToReady: parseInt(aiResult.monthsToReady) || 0,
        tailoredCV: aiResult.tailoredCV ?? [],
        drills: aiResult.drills ?? [],
        weeklyPlan: aiResult.weeklyPlan ?? [],
        companyIntel: aiResult.companyIntel ?? null,
        cvText,
        jobDescription: jobDescription ?? null,
        companyName: companyName ?? null,
        roleName: roleName ?? null,
        isSaved: false,
      })
      .returning();

    res.status(201).json(analysis);
  } catch (err) {
    req.log.error({ err, rawResponse: rawResponse.substring(0, 500) }, "Analysis creation failed");
    if (err instanceof SyntaxError) {
      res.status(500).json({ error: "AI returned malformed response. Please try again." });
    } else {
      res.status(500).json({ error: "Analysis failed. Please try again." });
    }
  }
});

// GET /analyses/:id — get single analysis
router.get("/analyses/:id", async (req, res): Promise<void> => {
  const params = GetAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.id, params.data.id));

  if (!analysis) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }

  res.json(analysis);
});

// PATCH /analyses/:id/save — toggle saved status
router.patch("/analyses/:id/save", async (req, res): Promise<void> => {
  const params = SaveAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SaveAnalysisBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [analysis] = await db
    .update(analysesTable)
    .set({ isSaved: body.data.isSaved })
    .where(eq(analysesTable.id, params.data.id))
    .returning();

  if (!analysis) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }

  res.json(analysis);
});

export default router;
