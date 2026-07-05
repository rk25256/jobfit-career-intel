import { Header, Footer, Ticker } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from 'wouter';
import { ArrowRight, FileText, Target, Zap, LayoutList } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Header />
      
      <main className="flex-1">
        {/* HERO */}
        <section className="py-24 md:py-32 px-6 max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-8">
            <div className="inline-block border border-border px-3 py-1 text-xs font-semibold tracking-widest uppercase text-muted-foreground">
              ISSUE N° 001 — THE CAREER REPORT
            </div>
            <h1 className="font-serif text-5xl md:text-7xl font-bold leading-tight text-foreground">
              Are you <em className="italic font-normal">actually</em> suitable for that job?
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed max-w-xl">
              Stop guessing. Get a brutally honest, editorially-crafted analysis of your fit, complete with a tailored CV, named coding drills, and a week-by-week prep roadmap.
            </p>
            <div className="pt-4 flex gap-4">
              <Link href="/analyse">
                <Button size="lg" className="h-14 px-8 rounded-none font-semibold tracking-widest uppercase text-xs">
                  Start Analysis <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="relative">
            {/* Sample Verdict Card */}
            <div className="bg-card border border-border p-8 shadow-2xl relative z-10 rotate-1 hover:rotate-0 transition-transform duration-500">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <div className="text-[0.65rem] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-2">CAREER REPORT</div>
                  <h3 className="font-serif text-2xl font-bold">Senior Product Designer</h3>
                  <p className="text-sm text-muted-foreground mt-1">@ Stripe</p>
                </div>
                <div className="bg-primary text-primary-foreground text-xs font-bold tracking-widest uppercase px-3 py-1">
                  Strong Fit
                </div>
              </div>
              <div className="flex gap-8 items-end mb-8 border-y border-border py-6">
                <div className="font-serif text-8xl font-bold leading-none tracking-tighter text-foreground">
                  82
                </div>
                <div className="pb-2 text-sm text-muted-foreground uppercase tracking-widest font-semibold">
                  / 100
                </div>
              </div>
              <p className="text-foreground/80 leading-relaxed">
                You have the requisite systems design experience and strong interaction chops, but you're missing the specific motion design background they demand. Be prepared to defend your prototyping process.
              </p>
            </div>
            
            {/* Decorative background card */}
            <div className="absolute inset-0 bg-muted border border-border -rotate-3 z-0 translate-x-4 translate-y-4"></div>
          </div>
        </section>

        <Ticker />

        {/* FEATURES */}
        <section className="py-24 px-6 max-w-[1400px] mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground mb-4">The Output</h2>
            <h3 className="font-serif text-4xl md:text-5xl font-bold">Editorial-grade Intelligence</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard 
              num="01"
              title="Fit Verdict"
              desc="A brutal, unvarnished 0-100 score and editorial summary of exactly where you stand against the JD."
              icon={<Target className="w-5 h-5" />}
            />
            <FeatureCard 
              num="02"
              title="Tailored CV"
              desc="Line-by-line bullet rewrites that reframe your existing experience to match what the company actually cares about."
              icon={<FileText className="w-5 h-5" />}
            />
            <FeatureCard 
              num="03"
              title="Named Drills"
              desc="Specific LeetCode problems, system design topics, and behavioral questions targeted at your exact gaps."
              icon={<Zap className="w-5 h-5" />}
            />
            <FeatureCard 
              num="04"
              title="Gap Roadmap"
              desc="A structured, week-by-week timeline telling you precisely what to study and build before the interview."
              icon={<LayoutList className="w-5 h-5" />}
            />
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="py-24 px-6 bg-muted/30 border-y border-border">
          <div className="max-w-[1400px] mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
              <div>
                <h2 className="font-sans text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground mb-4">Methodology</h2>
                <h3 className="font-serif text-4xl font-bold mb-8">How it works</h3>
                <p className="text-lg text-muted-foreground max-w-md">
                  We ingest your history and their demands, parsing the subtext of the job description to reveal the true requirements.
                </p>
              </div>
              <div className="space-y-12">
                <Step 
                  num="01"
                  title="Provide Your Story"
                  desc="Upload your CV or point us to your LinkedIn. We need the raw material of your career thus far."
                />
                <Step 
                  num="02"
                  title="Target The Role"
                  desc="Paste the unedited job description or give us the company and role title. We'll find what they're hiding."
                />
                <Step 
                  num="03"
                  title="Receive Your Briefing"
                  desc="Within 30 seconds, get a comprehensive, editorially-styled report mapping your path to the offer."
                />
              </div>
            </div>
          </div>
        </section>

        {/* CTA BANNER */}
        <section className="bg-foreground text-background py-24 px-6 text-center">
          <div className="max-w-2xl mx-auto space-y-8">
            <h2 className="font-serif text-4xl md:text-5xl font-bold">Stop applying blindly.</h2>
            <p className="text-background/70 text-lg">
              Get the intelligence you need to approach your next career move with ruthless precision.
            </p>
            <Link href="/analyse">
              <Button size="lg" className="h-14 px-8 rounded-none font-semibold tracking-widest uppercase text-xs bg-primary text-primary-foreground hover:bg-primary/90 border-0">
                Initiate Analysis
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function FeatureCard({ num, title, desc, icon }: { num: string, title: string, desc: string, icon: React.ReactNode }) {
  return (
    <Card className="rounded-none border-border bg-card hover:bg-muted/50 transition-colors">
      <CardContent className="p-8 flex flex-col h-full">
        <div className="flex justify-between items-start mb-12">
          <div className="w-10 h-10 bg-muted flex items-center justify-center border border-border">
            {icon}
          </div>
          <span className="font-sans text-xs font-bold text-muted-foreground">N° {num}</span>
        </div>
        <h4 className="font-serif text-xl font-bold mb-3">{title}</h4>
        <p className="text-sm text-muted-foreground leading-relaxed mt-auto">{desc}</p>
      </CardContent>
    </Card>
  );
}

function Step({ num, title, desc }: { num: string, title: string, desc: string }) {
  return (
    <div className="flex gap-6 border-t border-border pt-6">
      <div className="font-sans text-sm font-bold tracking-widest text-primary shrink-0">
        STEP {num}
      </div>
      <div>
        <h4 className="font-serif text-2xl font-bold mb-2">{title}</h4>
        <p className="text-muted-foreground leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}
