import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const analysesTable = pgTable("analyses", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  fitScore: integer("fit_score").notNull(),
  fitVerdict: text("fit_verdict").notNull(),
  summary: text("summary").notNull(),
  strengths: jsonb("strengths").notNull().$type<Array<{ title: string; description: string }>>(),
  gaps: jsonb("gaps").notNull().$type<Array<{ title: string; description: string; severity: string }>>(),
  requirementsMatched: integer("requirements_matched").notNull().default(0),
  totalRequirements: integer("total_requirements").notNull().default(0),
  monthsToReady: integer("months_to_ready").notNull().default(0),
  tailoredCV: jsonb("tailored_cv").notNull().$type<Array<{ original: string; tailored: string; section: string }>>(),
  drills: jsonb("drills").notNull().$type<Array<{ name: string; type: string; difficulty: string | null; rationale: string }>>(),
  weeklyPlan: jsonb("weekly_plan").notNull().$type<Array<{ week: number; focus: string; tasks: string[] }>>(),
  companyIntel: text("company_intel"),
  cvText: text("cv_text").notNull(),
  jobDescription: text("job_description"),
  companyName: text("company_name"),
  roleName: text("role_name"),
  isSaved: boolean("is_saved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnalysisSchema = createInsertSchema(analysesTable);
export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analysesTable.$inferSelect;
