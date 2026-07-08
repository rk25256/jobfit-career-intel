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
import { logger } from "../../lib/logger.js";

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

async function runAnalysis(id: string, params: {
  cvText: string;
  linkedInUrl?: string | null;
  jobDescription?: string | null;
  companyName?: string | null;
  roleName?: string | null;
}) {
  const { cvText, linkedInUrl, jobDescription, companyName, roleName } = params;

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
      "source": "<standard|cv-personalised>",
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
For EVERY section below, generate TWO kinds of questions and mix them together:
  (A) STANDARD questions — what this company asks every candidate at this level for this role type
  (B) CV-PERSONALISED questions — questions triggered by something specific in THIS candidate's CV: a project they listed, a skill they claim, a technology they used, a gap visible from their background, or an experience they mentioned
Label each with "source": "standard" or "source": "cv-personalised" inside the object (add this field).
The blend should feel like a real interviewer who read the CV before the call.

companyQuestions breakdown — provide ALL of the following:
  DS & Algorithms (subtype: ds-algo): 7 questions total
    - 4 standard: company's known OA/interview patterns (arrays, trees, DP, graphs, hash maps, recursion, sliding window — pick most relevant to this company)
    - 3 cv-personalised: based on data structures or algorithms visible or conspicuously absent from the CV (e.g. if they list a graph project → ask about BFS/DFS; if no DP experience → ask a DP warm-up)
    For each: 1-2 LeetCode problems, 2-3 theoryTopics, 1-2 followUpQuestions.

  System Design (subtype: system-design): 4 questions total
    - 2 standard: canonical system design questions at this role's level (intern/junior = component design; senior = distributed systems)
    - 2 cv-personalised: design questions about systems the candidate actually built or claims to know (e.g. if they built a REST API → "walk me through how you'd scale that API")
    For each: theoryTopics (2-3 concepts), followUpQuestions (1-2), leetcodeProblems=[].

  Language & Tech (subtype: language): 4 questions total
    - 2 standard: core language questions the JD requires (syntax, memory, concurrency, OOP/FP)
    - 2 cv-personalised: drill into specific frameworks/libraries the candidate listed (e.g. if they list React → "explain the React reconciliation algorithm"; if they list Flask → "how does Flask handle request context?")
    For each: theoryTopics (2-3 concepts), followUpQuestions (1-2), leetcodeProblems=[].

  Domain-Specific (subtype: domain): 3 questions total
    - 2 standard: role-relevant knowledge (OS/networking for systems, ML theory for ML, web fundamentals for frontend, etc.)
    - 1 cv-personalised: based on a domain topic the candidate touched in their CV projects or coursework
    For each: theoryTopics (2-3 concepts), followUpQuestions (1-2), leetcodeProblems=[].

  Behavioral (subtype: leadership|teamwork): 6 questions total
    - 3 standard: company's known behavioral framework (e.g. Amazon LP principles, Google googliness, Meta's growth mindset) — pick LPs/values most tested at this company
    - 3 cv-personalised: questions that explicitly reference a project, role, or experience named in the CV (e.g. "You listed X project — tell me about a time you had to make a hard technical decision on it")
    For each: leetcodeProblems=[], theoryTopics=[], followUpQuestions (1-2).

  Culture & Motivation (subtype: motivation|fit): 4 questions total
    - 2 standard: why this company, career goals, values alignment
    - 2 cv-personalised: questions about choices visible in their background (e.g. "You studied X but are applying for Y — walk me through that decision"; "Your CV shows you've worked mostly in Z — how does that translate here?")
    For each: leetcodeProblems=[], theoryTopics=[], followUpQuestions (1-2).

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
      throw new Error("AI returned unexpected response format");
    }

    rawResponse = block.text.trim();
    if (rawResponse.startsWith("```")) {
      rawResponse = rawResponse.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
    }

    const ai = JSON.parse(rawResponse);
    const monthsToReady = Math.max(0, parseInt(ai.monthsToReady) || 0);

    await db
      .update(analysesTable)
      .set({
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
          isExtra: d.isExtra ?? false,
          resources: d.resources ?? [],
        })),
        monthlyPlan: ai.monthlyPlan ?? [],
        companyQuestions: ai.companyQuestions ?? [],
        companyIntel: ai.companyIntel ?? null,
        status: "complete",
      })
      .where(eq(analysesTable.id, id));

    logger.info({ id }, "Analysis completed successfully");
  } catch (err) {
    logger.error({ err, id, rawResponse: rawResponse.substring(0, 500) }, "Background analysis failed");
    await db
      .update(analysesTable)
      .set({ status: "failed" })
      .where(eq(analysesTable.id, id));
  }
}

// POST /analyses — create a new analysis via AI (async)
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

  const id = randomUUID();

  // Insert a pending row immediately and return — AI runs in the background
  const [analysis] = await db
    .insert(analysesTable)
    .values({
      id,
      title: roleName && companyName
        ? `${roleName} @ ${companyName}`
        : jobDescription
          ? "Analysing..."
          : `${roleName ?? "Role"} @ ${companyName ?? "Company"}`,
      fitScore: 0,
      fitVerdict: "NOT READY",
      summary: "",
      strengths: [],
      gaps: [],
      requirementsMatched: 0,
      totalRequirements: 0,
      monthsToReady: 0,
      tailoredCV: [],
      drills: [],
      monthlyPlan: [],
      companyQuestions: [],
      companyIntel: null,
      cvText,
      jobDescription: jobDescription ?? null,
      companyName: companyName ?? null,
      roleName: roleName ?? null,
      status: "processing",
      isSaved: false,
    })
    .returning();

  // Respond immediately with the ID — client will poll GET /analyses/:id
  res.status(202).json({ id: analysis.id, status: "processing" });

  // Fire-and-forget background job (no await)
  runAnalysis(id, { cvText, linkedInUrl, jobDescription, companyName, roleName })
    .catch((err) => logger.error({ err, id }, "Unhandled error in runAnalysis"));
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
