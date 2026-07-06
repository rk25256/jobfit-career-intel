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
${cvText.substring(0, 6000)}

Return a JSON object with this EXACT schema. Every field is required:
{
  "title": "Role Name @ Company Name",
  "fitScore": <integer 0-100>,
  "fitVerdict": "<STRONG FIT|MODERATE FIT|NOT READY>",
  "summary": "<2-3 sentence brutally honest verdict — name specific strengths and specific gaps>",
  "strengths": [
    { "title": "<specific strength>", "description": "<1 sentence: why it matters for this role with CV evidence>" }
  ],
  "gaps": [
    {
      "title": "<specific gap>",
      "description": "<1-2 sentences: what's missing and why it matters for this role>",
      "severity": "<high|medium|low>",
      "resources": [
        { "title": "<resource name>", "url": "<real URL>", "type": "<course|article|video|book|practice>" }
      ]
    }
  ],
  "requirementsMatched": <integer>,
  "totalRequirements": <integer>,
  "monthsToReady": <integer — realistic months needed; 0 if already strong fit; max 6>,
  "tailoredCV": [
    { "original": "<exact bullet from CV>", "tailored": "<rewritten with JD keywords>", "section": "<Experience|Projects|Skills|Education>" }
  ],
  "monthlyPlan": [
    {
      "month": <integer starting from 1>,
      "focus": "<month theme>",
      "tasks": ["<specific task>", "<specific task>", "<specific task>"]
    }
  ],
  "companyQuestions": [
    {
      "question": "<specific interview question this company is known to ask>",
      "type": "<technical|behavioral|culture|role-specific>",
      "tip": "<1-2 sentences: how to answer for this company specifically — reference their values, products, or LP>",
      "leetcodeProblems": [
        { "title": "<LeetCode problem name e.g. 'Two Sum'>", "url": "https://leetcode.com/problems/[slug]/", "difficulty": "<Easy|Medium|Hard>" }
      ],
      "theoryTopics": ["<concept to study e.g. 'HashMap internals', 'BFS vs DFS'>"],
      "followUpQuestions": ["<likely follow-up e.g. 'What if the array is sorted?'>"]
    }
  ],
  "drills": [
    {
      "name": "<named drill — either the company question restated as a practice task, e.g. 'LeetCode: Two Sum' or 'Practice: STAR answer for leadership failure', or an extra drill not covered above>",
      "type": "<leetcode|system-design|behavioral|culture>",
      "difficulty": "<Easy|Medium|Hard|null>",
      "rationale": "<1 sentence: what to focus on when practising this — link it to the role or company>",
      "isExtra": <true if this is an additional drill beyond the company questions, false if it maps to a company question>,
      "resources": [
        { "title": "<resource name>", "url": "<real URL>" }
      ]
    }
  ],
  "companyIntel": "<2-3 sentences: engineering culture, what they look for, interview process>"
}

RULES:
- fitScore: 80-100 = STRONG FIT, 50-79 = MODERATE FIT, 0-49 = NOT READY
- monthlyPlan MUST have exactly monthsToReady entries. If monthsToReady is 0, provide 1 entry.
- Each gap MUST have exactly 2 resources with real URLs (Coursera, YouTube, LeetCode, GitHub, official docs)
- Provide exactly 4-5 strengths
- Provide exactly 5-7 gaps
- Provide exactly 5 tailored CV bullets
- Provide exactly 12 companyQuestions: 7 technical, 3 behavioral, 2 culture/role-specific
- For technical companyQuestions: populate leetcodeProblems (1-2 real problems), theoryTopics (2-3 concepts), followUpQuestions (1-2 follow-ups)
- For behavioral/culture companyQuestions: leetcodeProblems=[], theoryTopics=[], followUpQuestions (1-2 follow-ups only)
- drills MUST include one drill for EVERY companyQuestion (same topic, practice framing), PLUS 4 extra drills (isExtra:true) covering additional topics that may also come up at this company
- Each drill MUST have exactly 1 resource with a real URL. For LeetCode drills use the problem URL. For behavioral use a STAR-method guide. For system design use a relevant resource.
- LeetCode URLs: https://leetcode.com/problems/[slug]/
- Never use placeholder URLs like "example.com" or "#"`;

  let rawResponse = "";

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 16000,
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
