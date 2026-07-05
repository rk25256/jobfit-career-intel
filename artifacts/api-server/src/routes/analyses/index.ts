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

// GET /analyses — list all analyses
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
    ? `\nLinkedIn Profile URL: ${linkedInUrl}`
    : "";

  const systemPrompt = `You are a brutally honest career intelligence analyst. Your job is to give job seekers a rigorous, unvarnished assessment of their fit for a role. You identify real gaps with real resources, real strengths, and give concrete named prep materials.

You MUST respond with ONLY valid JSON — no markdown, no explanation, no preamble.`;

  const userPrompt = `Analyse this candidate's fit for the following role.

${targetDescription}${linkedInContext}

CV/Resume:
${cvText.substring(0, 8000)}

Return a JSON object with this EXACT schema. Every field is required:
{
  "title": "Role Name @ Company Name",
  "fitScore": <integer 0-100>,
  "fitVerdict": "<STRONG FIT|MODERATE FIT|NOT READY>",
  "summary": "<2-3 sentence brutally honest verdict — name specific strengths and specific gaps>",
  "strengths": [
    { "title": "<specific strength>", "description": "<why this matters for this role, with evidence from CV>" }
  ],
  "gaps": [
    {
      "title": "<specific gap>",
      "description": "<what's missing and exactly why it matters for this role>",
      "severity": "<high|medium|low>",
      "resources": [
        { "title": "<specific resource name e.g. 'MIT OCW 6.006 Algorithms'>", "url": "<real URL>", "type": "<course|article|video|book|practice>" }
      ]
    }
  ],
  "requirementsMatched": <integer>,
  "totalRequirements": <integer>,
  "monthsToReady": <integer — realistic months needed; 0 if already strong fit>,
  "tailoredCV": [
    { "original": "<exact bullet from CV>", "tailored": "<rewritten with JD keywords and stronger framing>", "section": "<Experience|Projects|Skills|Education>" }
  ],
  "drills": [
    {
      "name": "<specific named drill e.g. 'LeetCode #200 Number of Islands' or 'Design a URL Shortener' or 'Tell me about a time you failed'>",
      "type": "<leetcode|system-design|behavioral>",
      "difficulty": "<Easy|Medium|Hard|null>",
      "rationale": "<why this specific drill for this specific role>",
      "resources": [
        { "title": "<resource name e.g. 'LeetCode #200' or 'Grokking System Design'>", "url": "<real URL>" }
      ]
    }
  ],
  "monthlyPlan": [
    {
      "month": <integer starting from 1>,
      "focus": "<month theme e.g. 'DSA Fundamentals'>",
      "tasks": ["<specific actionable task>", "<another specific task>", "<another>"]
    }
  ],
  "companyQuestions": [
    {
      "question": "<specific interview question this company is known to ask>",
      "type": "<technical|behavioral|culture|role-specific>",
      "tip": "<exactly how to answer this for this company — reference their values, products, or culture>"
    }
  ],
  "companyIntel": "<3-4 sentences: company engineering culture, what they really look for, recent relevant news, interview process specifics>"
}

CRITICAL RULES:
- fitScore: 80-100 = STRONG FIT, 50-79 = MODERATE FIT, 0-49 = NOT READY
- monthlyPlan MUST have exactly monthsToReady entries (one per month). If monthsToReady is 0, provide 1 month anyway.
- Each gap MUST have 2-3 resources with real, working URLs (Coursera, YouTube, LeetCode, GitHub, official docs, etc.)
- Each drill MUST have 1-2 resources with real URLs
- Provide 5-8 strengths with specific evidence from the CV
- Provide 5-12 gaps — be brutally specific, not generic
- Provide 10-15 named drills (mix: ~6 leetcode, ~4 system-design, ~5 behavioral)
- Provide 8-15 tailored CV bullets that use exact keywords from the JD
- Provide 8-12 company-specific questions — research what this company actually asks
- companyQuestions tips must reference the specific company's values/products/culture
- For resources: use real URLs. For LeetCode: https://leetcode.com/problems/[slug]/. For YouTube: https://youtube.com/watch?v=[id]. For Coursera: https://coursera.org/learn/[slug].
- Never use placeholder URLs like "example.com" or "#"`;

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
    if (rawResponse.startsWith("```")) {
      rawResponse = rawResponse.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
    }

    const ai = JSON.parse(rawResponse);

    const monthsToReady = Math.max(0, parseInt(ai.monthsToReady) || 0);

    const id = randomUUID();
    const [analysis] = await db
      .insert(analysesTable)
      .values({
        id,
        title: ai.title ?? `${roleName ?? "Role"} @ ${companyName ?? "Company"}`,
        fitScore: Math.min(100, Math.max(0, parseInt(ai.fitScore) || 0)),
        fitVerdict: ai.fitVerdict ?? "NOT READY",
        summary: ai.summary ?? "",
        strengths: ai.strengths ?? [],
        gaps: (ai.gaps ?? []).map((g: any) => ({
          title: g.title ?? "",
          description: g.description ?? "",
          severity: g.severity ?? "medium",
          resources: g.resources ?? [],
        })),
        requirementsMatched: parseInt(ai.requirementsMatched) || 0,
        totalRequirements: parseInt(ai.totalRequirements) || 0,
        monthsToReady,
        tailoredCV: ai.tailoredCV ?? [],
        drills: (ai.drills ?? []).map((d: any) => ({
          name: d.name ?? "",
          type: d.type ?? "leetcode",
          difficulty: d.difficulty ?? null,
          rationale: d.rationale ?? "",
          resources: d.resources ?? [],
        })),
        monthlyPlan: ai.monthlyPlan ?? [],
        companyQuestions: ai.companyQuestions ?? [],
        companyIntel: ai.companyIntel ?? null,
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
