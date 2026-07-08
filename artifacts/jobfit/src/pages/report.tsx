import { Header, Footer } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useGetAnalysis, useSaveAnalysis, getGetAnalysisQueryKey } from '@workspace/api-client-react';
import { useParams, Link } from 'wouter';
import { Bookmark, BookmarkCheck, AlertTriangle, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isProcessing = (data: any) =>
    data?.status === 'processing' || data?.status === 'pending';

  const { data: analysis, isLoading, isError } = useGetAnalysis(id || '', {
    query: {
      enabled: !!id,
      queryKey: getGetAnalysisQueryKey(id || ''),
      // Poll every 3 s while the analysis is still being generated
      refetchInterval: (query) => isProcessing(query.state.data) ? 3000 : false,
    }
  });

  const saveMutation = useSaveAnalysis();

  const handleSaveToggle = () => {
    if (!analysis) return;
    const newSavedState = !analysis.isSaved;
    saveMutation.mutate({ id: analysis.id, data: { isSaved: newSavedState } }, {
      onSuccess: () => {
        queryClient.setQueryData(getGetAnalysisQueryKey(analysis.id), (old: any) =>
          old ? { ...old, isSaved: newSavedState } : old
        );
        toast({
          title: newSavedState ? 'Saved' : 'Unsaved',
          description: newSavedState ? 'Report saved to your analyses.' : 'Removed from saved analyses.'
        });
      }
    });
  };

  if (isLoading) return <ReportSkeleton />;

  // Still generating — show an animated waiting screen
  if (analysis && isProcessing(analysis)) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-8">
          <Loader2 className="w-16 h-16 animate-spin text-primary" strokeWidth={1} />
          <div>
            <h2 className="font-serif text-3xl font-bold mb-3">Generating your report...</h2>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Our AI analyst is reading your CV, cross-referencing the role, and preparing your brutal editorial briefing. Usually takes 60–90 seconds.
            </p>
          </div>
          <div className="w-64 h-1 bg-border relative overflow-hidden">
            <div className="absolute top-0 bottom-0 left-0 bg-primary animate-[marquee_2s_ease-in-out_infinite] w-1/2" />
          </div>
          <p className="text-xs text-muted-foreground tracking-widest uppercase">This page refreshes automatically</p>
        </main>
        <Footer />
      </div>
    );
  }

  // Analysis failed
  if (analysis?.status === 'failed') {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <h1 className="font-serif text-3xl font-bold">Analysis failed</h1>
            <p className="text-muted-foreground">Something went wrong generating your report. Please try again.</p>
            <Link href="/analyse">
              <Button className="mt-4 rounded-none h-12 px-8 uppercase tracking-widest text-xs font-bold">
                Try Again
              </Button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (isError || !analysis) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <h1 className="font-serif text-3xl font-bold">Report not found</h1>
            <p className="text-muted-foreground">This analysis doesn't exist or failed to load.</p>
            <Link href="/analyse">
              <Button className="mt-4 rounded-none h-12 px-8 uppercase tracking-widest text-xs font-bold">
                Start New Analysis
              </Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const verdictColorClass =
    analysis.fitVerdict === 'STRONG FIT' ? 'bg-verdict-strong text-white' :
    analysis.fitVerdict === 'MODERATE FIT' ? 'bg-verdict-moderate text-white' :
    'bg-verdict-not-ready text-white';

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Header />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-12">

        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div>
            <div className="font-sans text-[0.65rem] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-3">
              CAREER REPORT · {new Date(analysis.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
            </div>
            <h1 className="font-serif text-5xl md:text-6xl font-bold leading-tight">{analysis.title}</h1>
          </div>
          <div className="flex gap-3 shrink-0 flex-wrap">
            <Button
              variant={analysis.isSaved ? 'default' : 'outline'}
              className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs border-border"
              onClick={handleSaveToggle}
              disabled={saveMutation.isPending}
              data-testid="button-save"
            >
              {analysis.isSaved
                ? <><BookmarkCheck className="w-4 h-4 mr-2" /> Saved</>
                : <><Bookmark className="w-4 h-4 mr-2" /> Save</>}
            </Button>
            <Link href="/analyses">
              <Button variant="outline" className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs border-border" data-testid="link-analyses">
                My Analyses
              </Button>
            </Link>
            <Link href="/analyse">
              <Button className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs" data-testid="link-new-analysis">
                New Analysis
              </Button>
            </Link>
          </div>
        </div>

        {/* Hero Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16 animate-in fade-in slide-in-from-bottom-8 duration-700">
          {/* Verdict Card */}
          <Card className="rounded-none border-border bg-card lg:col-span-2">
            <CardContent className="p-8 md:p-12 h-full flex flex-col justify-between">
              <div className="flex justify-between items-start mb-12">
                <div className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Verdict</div>
                <div className={`text-xs font-bold tracking-widest uppercase px-4 py-1.5 ${verdictColorClass}`}>
                  {analysis.fitVerdict}
                </div>
              </div>
              <div className="flex flex-col md:flex-row md:items-end gap-10 md:gap-16">
                <div className="flex items-start shrink-0">
                  <div className="font-serif text-8xl md:text-[140px] font-bold leading-none tracking-tighter">
                    {analysis.fitScore}
                  </div>
                  <div className="text-xl md:text-3xl text-muted-foreground uppercase tracking-widest font-semibold mt-4 md:mt-8 ml-2">
                    / 100
                  </div>
                </div>
                <div className="flex-1 pb-4">
                  <p className="text-xl md:text-2xl font-serif text-foreground leading-snug">{analysis.summary}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
            <StatCard label="Strengths" value={(analysis.strengths ?? []).length.toString()} color="bg-primary" />
            <StatCard label="Gaps" value={(analysis.gaps ?? []).length.toString()} color="bg-destructive" />
            <StatCard label="Reqs Matched" value={`${analysis.requirementsMatched}/${analysis.totalRequirements}`} color="bg-muted-foreground" />
            <StatCard label="Months to Ready" value={analysis.monthsToReady === 0 ? 'Ready' : analysis.monthsToReady.toString()} color="bg-verdict-moderate" />
          </div>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-16 gap-y-16">

          {/* Main column */}
          <div className="lg:col-span-2 space-y-16">

            {/* Strengths */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
              <SectionHeader title="Strengths to Leverage" />
              <div className="space-y-6 mt-8">
                {(analysis.strengths ?? []).map((item, i) => (
                  <div key={i} className="flex gap-5 items-start" data-testid={`strength-item-${i}`}>
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-1" />
                    <div>
                      <h4 className="font-serif text-xl font-bold mb-1">{item.title}</h4>
                      <p className="text-muted-foreground leading-relaxed">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Gaps */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
              <SectionHeader title="Critical Gaps" />
              <div className="space-y-6 mt-8">
                {(analysis.gaps ?? []).map((item, i) => (
                  <div key={i} className="border border-border relative" data-testid={`gap-item-${i}`}>
                    <div className={`absolute top-0 right-0 h-full w-1 ${
                      item.severity === 'high' ? 'bg-destructive' :
                      item.severity === 'medium' ? 'bg-orange-500' : 'bg-yellow-500'
                    }`} />
                    <div className="p-6 pr-8">
                      <div className="flex gap-4 items-start mb-4">
                        <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${
                          item.severity === 'high' ? 'text-destructive' :
                          item.severity === 'medium' ? 'text-orange-500' : 'text-yellow-500'
                        }`} />
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <h4 className="font-serif text-xl font-bold">{item.title}</h4>
                            <span className="text-[10px] font-bold tracking-widest uppercase border border-border px-2 py-0.5 text-muted-foreground">
                              {item.severity}
                            </span>
                          </div>
                          <p className="text-muted-foreground leading-relaxed">{item.description}</p>
                        </div>
                      </div>
                      {item.resources && item.resources.length > 0 && (
                        <div className="ml-9 mt-4 pt-4 border-t border-border">
                          <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mb-3">Resources to Close This Gap</div>
                          <div className="flex flex-wrap gap-2">
                            {item.resources.map((r, j) => (
                              <a
                                key={j}
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-medium border border-border px-3 py-1.5 hover:bg-muted transition-colors"
                                data-testid={`gap-resource-${i}-${j}`}
                              >
                                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{r.type}</span>
                                <span>·</span>
                                {r.title}
                                <ExternalLink className="w-3 h-3 text-muted-foreground" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Tailored CV */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
              <SectionHeader title="CV Tailoring Strategy" />
              <p className="text-muted-foreground mt-6 mb-8 text-lg">
                Your current bullets aren't highlighting what this role demands. Here's exactly how to rewrite them.
              </p>
              <div className="space-y-6">
                {(analysis.tailoredCV ?? []).map((item, i) => (
                  <div key={i} className="border border-border" data-testid={`cv-bullet-${i}`}>
                    <div className="bg-muted px-4 py-2 border-b border-border font-sans text-[10px] font-bold tracking-widest uppercase text-muted-foreground">
                      {item.section}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                      <div className="p-5">
                        <div className="text-[10px] font-bold tracking-widest uppercase text-destructive mb-3">Original</div>
                        <p className="text-sm line-through opacity-60">{item.original}</p>
                      </div>
                      <div className="p-5">
                        <div className="text-[10px] font-bold tracking-widest uppercase text-green-600 mb-3">Tailored Rewrite</div>
                        <p className="text-sm font-medium">{item.tailored}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Company Questions */}
            {(analysis.companyQuestions ?? []).length > 0 && (
              <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-400">
                <SectionHeader title="Interview Question Bank" />
                <p className="text-muted-foreground mt-6 mb-8 text-lg">
                  Every question this company is known to ask for this role — grouped by category, tailored to your background.
                </p>
                <QuestionBank questions={analysis.companyQuestions ?? []} />
              </section>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-12">

            {/* Practice Bank */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
              <SectionHeader title="Practice Bank" />
              <p className="text-xs text-muted-foreground mt-3 mb-6 leading-relaxed">
                Every company question below as a drill, plus extras that may also come up.
              </p>

              {/* Company question drills */}
              {(analysis.drills ?? []).filter((d: any) => !d.isExtra).length > 0 && (
                <div className="mb-6">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mb-3 flex items-center gap-2">
                    <span className="flex-1 border-t border-border" />
                    <span>From Their Interview Questions</span>
                    <span className="flex-1 border-t border-border" />
                  </div>
                  <div className="space-y-3">
                    {(analysis.drills ?? []).filter((d: any) => !d.isExtra).map((drill: any, i: number) => (
                      <DrillCard key={i} drill={drill} index={i} />
                    ))}
                  </div>
                </div>
              )}

              {/* Extra drills */}
              {(analysis.drills ?? []).filter((d: any) => d.isExtra).length > 0 && (
                <div>
                  <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mb-3 flex items-center gap-2">
                    <span className="flex-1 border-t border-border" />
                    <span>Also May Come Up</span>
                    <span className="flex-1 border-t border-border" />
                  </div>
                  <div className="space-y-3">
                    {(analysis.drills ?? []).filter((d: any) => d.isExtra).map((drill: any, i: number) => (
                      <DrillCard key={i} drill={drill} index={i + 100} />
                    ))}
                  </div>
                </div>
              )}

              {/* Fallback: if AI didn't set isExtra, show all flat */}
              {(analysis.drills ?? []).every((d: any) => d.isExtra === undefined) && (
                <div className="space-y-3">
                  {(analysis.drills ?? []).map((drill: any, i: number) => (
                    <DrillCard key={i} drill={drill} index={i} />
                  ))}
                </div>
              )}
            </section>

            {/* Monthly Prep Plan */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
              <SectionHeader title="Month-by-Month Roadmap" />
              <div className="mt-6 border-l border-border ml-2 space-y-8 pb-4">
                {(analysis.monthlyPlan ?? []).map((plan, i) => (
                  <div key={i} className="relative pl-6" data-testid={`month-plan-${i}`}>
                    <div className="absolute -left-[5px] top-1.5 w-[9px] h-[9px] bg-primary rounded-full ring-4 ring-background" />
                    <div className="text-xs font-bold tracking-widest uppercase text-primary mb-1">
                      Month {plan.month}
                    </div>
                    <h4 className="font-serif font-bold text-lg mb-3">{plan.focus}</h4>
                    <ul className="space-y-2">
                      {(plan.tasks ?? []).map((task, j) => (
                        <li key={j} className="text-sm text-muted-foreground flex gap-2">
                          <span className="text-primary mt-0.5 shrink-0">·</span>
                          {task}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Company Intel */}
            {analysis.companyIntel && (
              <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-400">
                <SectionHeader title="Company Intel" />
                <div className="mt-6 p-6 bg-muted/30 border border-border text-sm text-muted-foreground leading-relaxed">
                  {analysis.companyIntel}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="border border-border p-6 bg-card relative overflow-hidden flex flex-col justify-center h-32" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className={`absolute right-0 top-0 bottom-0 w-1.5 ${color}`} />
      <div className="font-sans text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-2">{label}</div>
      <div className="font-serif text-4xl font-bold">{value}</div>
    </div>
  );
}

const QUESTION_GROUPS: { label: string; subtypes: string[]; color: string }[] = [
  { label: 'DS & Algorithms',   subtypes: ['ds-algo'],               color: 'bg-primary text-white' },
  { label: 'System Design',     subtypes: ['system-design'],          color: 'bg-foreground text-background' },
  { label: 'Language & Tech',   subtypes: ['language'],               color: 'bg-blue-600 text-white' },
  { label: 'Domain-Specific',   subtypes: ['domain'],                 color: 'bg-orange-600 text-white' },
  { label: 'Behavioral',        subtypes: ['leadership','teamwork'],  color: 'bg-muted text-foreground border border-border' },
  { label: 'Culture & Fit',     subtypes: ['motivation','fit','culture','role-specific'], color: 'border border-border text-muted-foreground' },
];

function QuestionBank({ questions }: { questions: any[] }) {
  const grouped = QUESTION_GROUPS.map(g => ({
    ...g,
    items: questions.filter(q =>
      g.subtypes.includes(q.subtype ?? '') ||
      // fallback: bucket by type if subtype missing
      (g.subtypes.includes('ds-algo') && q.type === 'technical' && !q.subtype) ||
      (g.label === 'Behavioral' && q.type === 'behavioral' && !q.subtype) ||
      (g.label === 'Culture & Fit' && (q.type === 'culture' || q.type === 'role-specific') && !q.subtype)
    ),
  })).filter(g => g.items.length > 0);

  // catch-all for any questions that didn't land in a group
  const placed = new Set(grouped.flatMap(g => g.items));
  const ungrouped = questions.filter(q => !placed.has(q));

  return (
    <div className="space-y-10">
      {grouped.map((group, gi) => (
        <div key={gi}>
          <div className="flex items-center gap-3 mb-5">
            <span className={`text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 ${group.color}`}>
              {group.label}
            </span>
            <span className="text-[10px] text-muted-foreground">{group.items.length} question{group.items.length !== 1 ? 's' : ''}</span>
            <span className="flex-1 border-t border-border" />
          </div>
          <div className="space-y-5">
            {group.items.map((q: any, i: number) => (
              <QuestionCard key={i} q={q} index={`${gi}-${i}`} />
            ))}
          </div>
        </div>
      ))}
      {ungrouped.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-5">
            <span className="text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 border border-border text-muted-foreground">Other</span>
            <span className="flex-1 border-t border-border" />
          </div>
          <div className="space-y-5">
            {ungrouped.map((q: any, i: number) => <QuestionCard key={i} q={q} index={`ug-${i}`} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionCard({ q, index }: { q: any; index: string }) {
  const isCvPersonalised = q.source === 'cv-personalised';
  return (
    <div className={`border ${isCvPersonalised ? 'border-primary/40 bg-primary/[0.02]' : 'border-border'}`} data-testid={`company-question-${index}`}>
      <div className="p-6">
        {/* Source badge */}
        {q.source && (
          <div className="mb-3">
            <span className={`text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 ${
              isCvPersonalised
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'bg-muted text-muted-foreground'
            }`}>
              {isCvPersonalised ? '✦ CV Personalised' : 'Standard'}
            </span>
          </div>
        )}

        {/* Question */}
        <h4 className="font-serif text-lg font-bold mb-4">"{q.question}"</h4>

        {/* How to Answer */}
        <div className="mb-4">
          <div className="text-[10px] font-bold tracking-widest uppercase text-primary mb-2">How to Answer</div>
          <p className="text-sm text-muted-foreground leading-relaxed">{q.tip}</p>
        </div>

        {/* LeetCode Practice */}
        {(q.leetcodeProblems ?? []).length > 0 && (
          <div className="pt-4 border-t border-border mb-4">
            <div className="text-[10px] font-bold tracking-widest uppercase text-primary mb-3">Practice on LeetCode</div>
            <div className="flex flex-col gap-2">
              {(q.leetcodeProblems ?? []).map((p: any, j: number) => (
                <a key={j} href={p.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center justify-between gap-3 text-sm font-medium hover:underline">
                  <span className="flex items-center gap-2">
                    <ExternalLink className="w-3.5 h-3.5 text-primary shrink-0" />
                    {p.title}
                  </span>
                  <span className={`text-[9px] font-bold tracking-widest uppercase shrink-0 ${
                    p.difficulty === 'Hard' ? 'text-destructive' :
                    p.difficulty === 'Medium' ? 'text-orange-500' : 'text-green-600'
                  }`}>{p.difficulty}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Theory Topics */}
        {(q.theoryTopics ?? []).length > 0 && (
          <div className="pt-4 border-t border-border mb-4">
            <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mb-3">Theory to Study</div>
            <div className="flex flex-wrap gap-2">
              {(q.theoryTopics ?? []).map((t: string, j: number) => (
                <span key={j} className="text-xs border border-border px-2.5 py-1 bg-muted/40">{t}</span>
              ))}
            </div>
          </div>
        )}

        {/* Follow-ups */}
        {(q.followUpQuestions ?? []).length > 0 && (
          <div className="pt-4 border-t border-border">
            <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mb-2">Likely Follow-ups</div>
            <ul className="space-y-1.5">
              {(q.followUpQuestions ?? []).map((fq: string, j: number) => (
                <li key={j} className="text-xs text-muted-foreground flex gap-2">
                  <span className="text-primary shrink-0">›</span>{fq}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function DrillCard({ drill, index }: { drill: any; index: number }) {
  return (
    <div className="border border-border" data-testid={`drill-item-${index}`}>
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <span className={`text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 ${
            drill.type === 'leetcode' ? 'bg-primary text-white' :
            drill.type === 'system-design' ? 'bg-foreground text-background' :
            'bg-muted text-muted-foreground border border-border'
          }`}>
            {drill.type}
          </span>
          {drill.difficulty && (
            <span className={`text-[10px] font-bold tracking-widest uppercase ${
              drill.difficulty.toLowerCase() === 'hard' ? 'text-destructive' :
              drill.difficulty.toLowerCase() === 'medium' ? 'text-orange-500' : 'text-green-600'
            }`}>
              {drill.difficulty}
            </span>
          )}
        </div>
        <h4 className="font-serif font-bold text-sm mb-1.5">{drill.name}</h4>
        <p className="text-xs text-muted-foreground leading-relaxed mb-3">{drill.rationale}</p>
        {(drill.resources ?? []).length > 0 && (
          <div className="flex flex-col gap-1 pt-3 border-t border-border">
            {(drill.resources ?? []).map((r: any, j: number) => (
              <a
                key={j}
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                data-testid={`drill-resource-${index}-${j}`}
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                {r.title}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="border-b border-border pb-4">
      <h3 className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-foreground">{title}</h3>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Header />
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <Skeleton className="h-4 w-48 mb-4 rounded-none" />
            <Skeleton className="h-16 w-[400px] md:w-[600px] rounded-none" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-12 w-28 rounded-none" />
            <Skeleton className="h-12 w-36 rounded-none" />
            <Skeleton className="h-12 w-40 rounded-none" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16">
          <Skeleton className="h-80 lg:col-span-2 rounded-none" />
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-16 gap-y-16">
          <div className="lg:col-span-2 space-y-16">
            <div>
              <Skeleton className="h-5 w-48 mb-8 rounded-none" />
              <div className="space-y-6">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 rounded-none" />)}
              </div>
            </div>
            <div>
              <Skeleton className="h-5 w-40 mb-8 rounded-none" />
              <div className="space-y-6">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-36 rounded-none" />)}
              </div>
            </div>
          </div>
          <div className="space-y-12">
            <div>
              <Skeleton className="h-5 w-36 mb-6 rounded-none" />
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-none" />)}
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
