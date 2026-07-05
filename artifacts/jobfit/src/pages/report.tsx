import { Header, Footer } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useGetAnalysis, useSaveAnalysis, getGetAnalysisQueryKey } from '@workspace/api-client-react';
import { useParams, Link } from 'wouter';
import { Bookmark, BookmarkCheck, ChevronRight, AlertTriangle, CheckCircle2, Clock, Target, CalendarDays, ExternalLink, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: analysis, isLoading, isError } = useGetAnalysis(id || '', {
    query: {
      enabled: !!id,
      queryKey: getGetAnalysisQueryKey(id || '')
    }
  });

  const saveMutation = useSaveAnalysis();

  const handleSaveToggle = () => {
    if (!analysis) return;
    const newSavedState = !analysis.isSaved;
    
    saveMutation.mutate({ id: analysis.id, data: { isSaved: newSavedState } }, {
      onSuccess: () => {
        // Optimistic UI update using setQueryData
        queryClient.setQueryData(getGetAnalysisQueryKey(analysis.id), (old: any) => 
          old ? { ...old, isSaved: newSavedState } : old
        );
        toast({ 
          title: newSavedState ? 'Saved' : 'Unsaved', 
          description: newSavedState ? 'Report saved to your analyses.' : 'Report removed from saved analyses.'
        });
      }
    });
  };

  if (isLoading) {
    return <ReportSkeleton />;
  }

  if (isError || !analysis) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <h1 className="font-serif text-3xl font-bold">Report not found</h1>
            <p className="text-muted-foreground">The analysis you are looking for doesn't exist or there was an error loading it.</p>
            <Link href="/analyse">
              <Button className="mt-4 rounded-none h-12 px-8 uppercase tracking-widest text-xs font-bold">Start New Analysis</Button>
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
              CAREER REPORT · {new Date(analysis.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
            <h1 className="font-serif text-5xl md:text-6xl font-bold leading-tight">
              {analysis.title}
            </h1>
          </div>
          <div className="flex gap-4 shrink-0">
            <Button 
              variant="outline" 
              className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs border-border"
              onClick={handleSaveToggle}
              disabled={saveMutation.isPending}
            >
              {analysis.isSaved ? <><BookmarkCheck className="w-4 h-4 mr-2" /> Saved</> : <><Bookmark className="w-4 h-4 mr-2" /> Save</>}
            </Button>
            <Link href="/analyses">
              <Button variant="outline" className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs border-border">
                My Analyses
              </Button>
            </Link>
            <Link href="/analyse">
              <Button className="h-12 px-6 rounded-none font-semibold tracking-widest uppercase text-xs">
                New Analysis
              </Button>
            </Link>
          </div>
        </div>

        {/* Hero Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16 animate-in fade-in slide-in-from-bottom-8 duration-700">
          {/* Verdict Card (Left, takes 2 cols) */}
          <Card className="rounded-none border-border bg-card lg:col-span-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
            <CardContent className="p-8 md:p-12 h-full flex flex-col justify-between relative z-10">
              <div className="flex justify-between items-start mb-12">
                <div className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">The Verdict</div>
                <div className={`text-xs font-bold tracking-widest uppercase px-4 py-1.5 ${verdictColorClass}`}>
                  {analysis.fitVerdict}
                </div>
              </div>
              
              <div className="flex flex-col md:flex-row md:items-end gap-10 md:gap-16">
                <div className="flex items-start">
                  <div className="font-serif text-8xl md:text-[140px] font-bold leading-none tracking-tighter text-foreground">
                    {analysis.fitScore}
                  </div>
                  <div className="text-xl md:text-3xl text-muted-foreground uppercase tracking-widest font-semibold mt-4 md:mt-8 ml-2">
                    / 100
                  </div>
                </div>
                <div className="flex-1 pb-4">
                  <p className="text-xl md:text-2xl font-serif text-foreground leading-snug">
                    {analysis.summary}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats Grid (Right, takes 1 col) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
            <StatCard 
              label="Strengths" 
              value={analysis.strengths.length.toString()} 
              color="bg-primary"
            />
            <StatCard 
              label="Gaps" 
              value={analysis.gaps.length.toString()} 
              color="bg-destructive"
            />
            <StatCard 
              label="Reqs Matched" 
              value={`${analysis.requirementsMatched}/${analysis.totalRequirements}`} 
              color="bg-muted-foreground"
            />
            <StatCard 
              label="Months to Ready" 
              value={analysis.monthsToReady.toString()} 
              color="bg-verdict-moderate"
            />
          </div>
        </div>

        {/* Content Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          {/* Main Column */}
          <div className="lg:col-span-2 space-y-16">
            {/* Strengths */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
              <SectionHeader title="Strengths to Leverage" />
              <div className="space-y-6 mt-8">
                {analysis.strengths.map((item, i) => (
                  <div key={i} className="flex gap-6 items-start">
                    <CheckCircle2 className="w-6 h-6 text-primary shrink-0 mt-1" />
                    <div>
                      <h4 className="font-serif text-xl font-bold mb-2">{item.title}</h4>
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
                {analysis.gaps.map((item, i) => (
                  <div key={i} className="border border-border p-6 relative">
                    <div className={`absolute top-0 right-0 h-full w-1 ${
                      item.severity === 'high' ? 'bg-destructive' : 
                      item.severity === 'medium' ? 'bg-orange-500' : 'bg-yellow-500'
                    }`} />
                    <div className="flex gap-4 items-start pr-4">
                      <AlertTriangle className={`w-5 h-5 shrink-0 mt-1 ${
                        item.severity === 'high' ? 'text-destructive' : 
                        item.severity === 'medium' ? 'text-orange-500' : 'text-yellow-500'
                      }`} />
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-serif text-xl font-bold">{item.title}</h4>
                          <span className="text-[10px] font-bold tracking-widest uppercase border px-2 py-0.5 border-border text-muted-foreground">
                            {item.severity} severity
                          </span>
                        </div>
                        <p className="text-muted-foreground leading-relaxed">{item.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Tailored CV */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
              <SectionHeader title="CV Tailoring Strategy" />
              <p className="text-muted-foreground mb-8 mt-6 text-lg">
                Your current bullets aren't highlighting what this specific role demands. Here is exactly how to rewrite them.
              </p>
              <div className="space-y-8">
                {analysis.tailoredCV.map((item, i) => (
                  <div key={i} className="border border-border">
                    <div className="bg-muted px-4 py-2 border-b border-border font-sans text-xs font-bold tracking-widest uppercase text-muted-foreground">
                      SECTION: {item.section}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                      <div className="p-6 bg-red-50/50 dark:bg-red-950/10">
                        <div className="text-[10px] font-bold tracking-widest uppercase text-destructive mb-3">Original Bullet</div>
                        <p className="text-sm line-through opacity-70">{item.original}</p>
                      </div>
                      <div className="p-6 bg-green-50/50 dark:bg-green-950/10">
                        <div className="text-[10px] font-bold tracking-widest uppercase text-green-600 mb-3">Tailored Rewrite</div>
                        <p className="text-sm font-medium">{item.tailored}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar Column */}
          <div className="space-y-12">
            {/* Drills */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
              <SectionHeader title="Named Drills" />
              <div className="space-y-4 mt-6">
                {analysis.drills.map((drill, i) => (
                  <Card key={i} className="rounded-none border-border shadow-none">
                    <CardContent className="p-5">
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-[10px] font-bold tracking-widest uppercase bg-muted px-2 py-1 text-muted-foreground">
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
                      <h4 className="font-serif font-bold text-lg mb-2">{drill.name}</h4>
                      <p className="text-sm text-muted-foreground">{drill.rationale}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            {/* Weekly Plan */}
            <section className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
              <SectionHeader title="Prep Roadmap" />
              <div className="mt-6 border-l border-border ml-2 space-y-8 pb-4">
                {analysis.weeklyPlan.map((plan, i) => (
                  <div key={i} className="relative pl-6">
                    <div className="absolute -left-[5px] top-1.5 w-[9px] h-[9px] bg-primary rounded-full ring-4 ring-background" />
                    <div className="text-xs font-bold tracking-widest uppercase text-primary mb-1">
                      Week {plan.week}
                    </div>
                    <h4 className="font-serif font-bold text-lg mb-3">{plan.focus}</h4>
                    <ul className="space-y-2">
                      {plan.tasks.map((task, j) => (
                        <li key={j} className="text-sm text-muted-foreground flex gap-2">
                          <span className="text-primary mt-0.5">•</span>
                          {task}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Company Intel (if available) */}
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

function StatCard({ label, value, color }: { label: string, value: string, color: string }) {
  return (
    <div className="border border-border p-6 bg-card relative overflow-hidden flex flex-col justify-center h-32">
      <div className={`absolute right-0 top-0 bottom-0 w-2 ${color}`} />
      <div className="font-sans text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-2">
        {label}
      </div>
      <div className="font-serif text-4xl font-bold">
        {value}
      </div>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="border-b border-border pb-4">
      <h3 className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-foreground">
        {title}
      </h3>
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
          <div className="flex gap-4">
            <Skeleton className="h-12 w-32 rounded-none" />
            <Skeleton className="h-12 w-32 rounded-none" />
            <Skeleton className="h-12 w-40 rounded-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16">
          <Skeleton className="h-80 lg:col-span-2 rounded-none" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
            <Skeleton className="h-32 rounded-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          <div className="lg:col-span-2 space-y-16">
            <div>
              <Skeleton className="h-6 w-64 mb-8 rounded-none" />
              <div className="space-y-6">
                <Skeleton className="h-24 w-full rounded-none" />
                <Skeleton className="h-24 w-full rounded-none" />
                <Skeleton className="h-24 w-full rounded-none" />
              </div>
            </div>
            <div>
              <Skeleton className="h-6 w-64 mb-8 rounded-none" />
              <div className="space-y-6">
                <Skeleton className="h-32 w-full rounded-none" />
                <Skeleton className="h-32 w-full rounded-none" />
              </div>
            </div>
          </div>
          <div className="space-y-12">
            <div>
              <Skeleton className="h-6 w-48 mb-8 rounded-none" />
              <div className="space-y-4">
                <Skeleton className="h-32 w-full rounded-none" />
                <Skeleton className="h-32 w-full rounded-none" />
                <Skeleton className="h-32 w-full rounded-none" />
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
