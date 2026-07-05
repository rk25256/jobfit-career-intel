import React from 'react';
import { Link } from 'wouter';

export function Header({ step }: { step?: string }) {
  return (
    <header className="w-full border-b border-border bg-background sticky top-0 z-50">
      <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-4 group">
          <div className="bg-foreground text-background font-serif font-bold h-8 w-8 flex items-center justify-center text-sm">
            JF
          </div>
          <span className="font-sans text-xs font-semibold tracking-[0.2em] uppercase text-foreground/80 group-hover:text-foreground transition-colors">
            JobFit / Editorial Career Intel
          </span>
        </Link>

        <div className="flex items-center gap-6">
          <Link href="/analyses" className="font-sans text-xs font-semibold tracking-widest uppercase text-foreground/60 hover:text-foreground transition-colors">
            Analyses
          </Link>
          {step && (
            <div className="font-sans text-xs font-semibold tracking-widest uppercase text-primary">
              {step}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="w-full border-t border-border bg-background py-12 mt-auto">
      <div className="max-w-[1400px] mx-auto px-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-4">
          <div className="bg-foreground text-background font-serif font-bold h-10 w-10 flex items-center justify-center text-lg">
            JF
          </div>
          <div>
            <div className="font-sans text-xs font-semibold tracking-[0.2em] uppercase">JobFit</div>
            <div className="font-serif text-sm text-muted-foreground mt-1">Editorial Career Intelligence</div>
          </div>
        </div>
        
        <div className="flex gap-8">
          <Link href="/" className="font-sans text-xs font-semibold tracking-widest uppercase text-foreground/60 hover:text-foreground transition-colors">Home</Link>
          <Link href="/analyses" className="font-sans text-xs font-semibold tracking-widest uppercase text-foreground/60 hover:text-foreground transition-colors">My Analyses</Link>
          <Link href="/analyse" className="font-sans text-xs font-semibold tracking-widest uppercase text-foreground/60 hover:text-foreground transition-colors">New Analysis</Link>
        </div>
      </div>
    </footer>
  );
}

export function Ticker() {
  return (
    <div className="w-full bg-foreground text-background overflow-hidden py-3 border-y border-foreground flex whitespace-nowrap">
      <div className="animate-[marquee_20s_linear_infinite] flex items-center gap-8">
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">NAMED LEETCODE DRILLS</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">BEHAVIORAL BANK</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">GAP ROADMAP</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">COMPANY INTEL</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">WEEKLY TIMELINE</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
      </div>
      <div className="animate-[marquee_20s_linear_infinite] flex items-center gap-8 pl-8">
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">NAMED LEETCODE DRILLS</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">BEHAVIORAL BANK</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">GAP ROADMAP</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">COMPANY INTEL</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="font-sans text-xs font-semibold tracking-[0.25em] uppercase">WEEKLY TIMELINE</span>
        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
      </div>
    </div>
  );
}
