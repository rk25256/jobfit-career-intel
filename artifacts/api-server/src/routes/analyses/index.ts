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
      "description": "<1-2 sentences: what's missing and why it matters>",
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
      "question": "<specific interview question>",
      "type": "<technical|behavioral|culture|role-specific>",
      "subtype": "<ds-algo|system-design|language|domain|leadership|teamwork|motivation|fit>",
      "tip": "<1-2 sentences: how to answer for this company — reference their values, products, LP, or interview style>",
      "leetcodeProblems": [
        { "title": "<problem name>", "url": "https://leetcode.com/problems/[slug]/", "difficulty": "<Easy|Medium|Hard>" }
      ],
      "theoryTopics": ["<concept to study>"],
      "followUpQuestions": ["<likely follow-up the interviewer will ask>"]
    }
  ],
  "drills": [
    {
      "name": "<practice task name e.g. 'LeetCode: Two Sum', 'System Design: URL Shortener', 'STAR: conflict with teammate'>",
      "type": "<leetcode|system-design|behavioral>",
      "difficulty": "<Easy|Medium|Hard|null>",
      "rationale": "<1 sentence: what to focus on — tie it to the role or company>",
      "isExtra": <true if this covers additional ground beyond the companyQuestions, false if it maps directly to one>,
      "resources": [
        { "title": "<resource name>", "url": "<real URL>" }
      ]
    }
  ],
  "companyIntel": "<2-3 sentences: engineering culture, what they look for, interview process>"
}

QUESTION GENERATION RULES — read carefully:
You must generate a COMPREHENSIVE question bank that covers virtually everything this company is known to ask for this type of role. Cross-reference the candidate's CV to add targeted questions about their specific projects, tech stack, claimed skills, and any notable gaps.

companyQuestions breakdown — provide ALL of the following:
  DS & Algorithms (subtype: ds-algo): 6 questions — arrays/strings, trees/graphs, DP, sorting/searching, hash maps, recursion. Pick the ones most relevant to this company's known OA/interview style. For each: 1-2 LeetCode problems, 2-3 theory topics, 1-2 follow-ups.
  System Design (subtype: system-design): 3 questions — scaled to the role level (intern/junior = simpler components; senior = full distributed systems). For each: theoryTopics only (no LeetCode), 1-2 follow-ups.
  Language & Tech (subtype: language): 3 questions — probe the specific languages/frameworks on the CV AND those required by the JD that the candidate is weak on. For each: theoryTopics (2-3 concepts), 1-2 follow-ups, no LeetCode.
  Domain-Specific (subtype: domain): 2 questions — role-specific knowledge (e.g. OS/networking for systems roles, ML for ML roles, web fundamentals for frontend). For each: theoryTopics, follow-ups.
  Behavioral (subtype: leadership|teamwork): 5 questions — use the company's known framework (e.g. Amazon LP, Google googliness). Reference specific experiences or projects from the CV where possible. No LeetCode, no theoryTopics, 1-2 follow-ups.
  Culture & Motivation (subtype: motivation|fit): 3 questions — why this company, why this role, career goals. Tie tips to this company's specific culture/mission. No LeetCode, no theoryTopics, 1-2 follow-ups.

drills MUST include:
  - One drill for every ds-algo and system-design companyQuestion (isExtra: false)
  - One drill for every language/domain companyQuestion where hands-on practice applies (isExtra: false)
  - 3 extra drills (isExtra: true) covering additional adjacent topics this company may also probe

OTHER RULES:
- fitScore: 80-100 = STRONG FIT, 50-79 = MODERATE FIT, 0-49 = NOT READY
- monthlyPlan MUST have exactly monthsToReady entries. If monthsToReady is 0, provide 1 entry.
- Each gap MUST have exactly 2 resources with real URLs
- Provide 4-5 strengths, 5-7 gaps, 3 tailored CV bullets
- Each drill: exactly 1 resource with a real URL. LeetCode drills → problem URL. Behavioral → STAR guide. System design → relevant resource.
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
